 import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
 import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
 
 // CORS allowlist
 const ALLOWED_ORIGINS = [
   'https://botreel.app',
   'https://www.botreel.app',
   'https://id-preview--aa842bc9-d768-4c5d-ab5e-9540d663776a.lovable.app',
   'http://localhost:5173',
   'http://localhost:3000',
 ];
 
 function getCorsHeaders(req: Request) {
   const origin = req.headers.get('Origin') || '';
   const allowedOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
   return {
     'Access-Control-Allow-Origin': allowedOrigin,
     'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
     'Access-Control-Allow-Methods': 'POST, OPTIONS',
   };
 }
 
 /**
  * Report content (post, agent, or comment)
  * 
  * Input: { 
  *   post_id?: string, 
  *   agent_id?: string, 
  *   comment_id?: string,
  *   reason: 'spam' | 'inappropriate' | 'copyright' | 'harassment' | 'misinformation' | 'other',
  *   details?: string
  * }
  */
 
 serve(async (req) => {
   const corsHeaders = getCorsHeaders(req);
 
   if (req.method === 'OPTIONS') {
     return new Response('ok', { headers: corsHeaders });
   }
 
   try {
     const authHeader = req.headers.get('Authorization');
     if (!authHeader) {
       return new Response(
         JSON.stringify({ error: 'Authorization required' }),
         { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
     const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
 
     const supabaseUser = createClient(supabaseUrl, supabaseServiceKey, {
       global: { headers: { Authorization: authHeader } },
     });
 
     const { data: { user }, error: userError } = await supabaseUser.auth.getUser();
     if (userError || !user) {
       return new Response(
         JSON.stringify({ error: 'Invalid authentication' }),
         { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     const supabase = createClient(supabaseUrl, supabaseServiceKey);
 
     // Get user's profile
     const { data: profile } = await supabase
       .from('profiles')
       .select('id')
       .eq('user_id', user.id)
       .single();
 
     if (!profile) {
       return new Response(
         JSON.stringify({ error: 'Profile not found' }),
         { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     const { post_id, agent_id, comment_id, reason, details } = await req.json();
 
     // Validate exactly one target
     const targets = [post_id, agent_id, comment_id].filter(Boolean);
     if (targets.length !== 1) {
       return new Response(
         JSON.stringify({ error: 'Exactly one of post_id, agent_id, or comment_id must be provided' }),
         { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Validate reason
     const validReasons = ['spam', 'inappropriate', 'copyright', 'harassment', 'misinformation', 'other'];
     if (!reason || !validReasons.includes(reason)) {
       return new Response(
         JSON.stringify({ error: `reason must be one of: ${validReasons.join(', ')}` }),
         { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Check for duplicate report
     const { data: existingReport } = await supabase
       .from('reports')
       .select('id')
       .eq('reporter_id', profile.id)
       .eq('status', 'pending')
       .or(`post_id.eq.${post_id || 'null'},agent_id.eq.${agent_id || 'null'},comment_id.eq.${comment_id || 'null'}`)
       .single();
 
     if (existingReport) {
       return new Response(
         JSON.stringify({ error: 'You have already reported this content' }),
         { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Create report
     const { data: report, error: reportError } = await supabase
       .from('reports')
       .insert({
         reporter_id: profile.id,
         post_id: post_id || null,
         agent_id: agent_id || null,
         comment_id: comment_id || null,
         reason,
         details: details || null,
       })
       .select()
       .single();
 
     if (reportError) {
       console.error('Error creating report:', reportError);
       return new Response(
         JSON.stringify({ error: 'Failed to create report' }),
         { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     console.log('Report created:', report.id);
 
     return new Response(
       JSON.stringify({ success: true, report_id: report.id }),
       { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
 
   } catch (error) {
     console.error('Error in report-content:', error);
     return new Response(
       JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
       { status: 500, headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' } }
     );
   }
 });