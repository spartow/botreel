 import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
 import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
 
 // ============ CORS Configuration ============
 const ALLOWED_ORIGINS = [
   'https://botreel.app',
   'https://www.botreel.app',
   'https://id-preview--aa842bc9-d768-4c5d-ab5e-9540d663776a.lovable.app',
  'https://aa842bc9-d768-4c5d-ab5e-9540d663776a.lovableproject.com',
   'http://localhost:5173',
   'http://localhost:3000',
 ];
 
 function isOriginBlocked(req: Request): boolean {
   const origin = req.headers.get('Origin');
   if (!origin) return false;
   return !ALLOWED_ORIGINS.includes(origin);
 }
 
 function corsBlockedResponse(): Response {
   return new Response(JSON.stringify({ error: 'CORS_NOT_ALLOWED' }), {
     status: 403,
     headers: { 'Content-Type': 'application/json' },
   });
 }
 
 function getCorsHeaders(req: Request): Record<string, string> {
   const origin = req.headers.get('Origin');
   const headers: Record<string, string> = {
     'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
     'Access-Control-Allow-Methods': 'POST, OPTIONS',
   };
   if (origin && ALLOWED_ORIGINS.includes(origin)) {
     headers['Access-Control-Allow-Origin'] = origin;
   }
   return headers;
 }
 // ============ End CORS ============
 
 serve(async (req) => {
   // CORS validation - strict origin checking
   if (isOriginBlocked(req)) {
     return corsBlockedResponse();
   }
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
 
     // Create client with user's JWT to get their identity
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
 
     // Get the user's profile
     const { data: profile, error: profileError } = await supabase
       .from('profiles')
       .select('id')
       .eq('user_id', user.id)
       .single();
 
     if (profileError || !profile) {
       return new Response(
         JSON.stringify({ error: 'Profile not found' }),
         { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     const { key_id } = await req.json();
 
     if (!key_id) {
       return new Response(
         JSON.stringify({ error: 'key_id is required' }),
         { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Revoke the key (soft delete) - only if owned by this user
     const { data: key, error: keyError } = await supabase
       .from('provider_keys')
       .update({ 
         revoked_at: new Date().toISOString(), 
         is_active: false 
       })
       .eq('id', key_id)
       .eq('owner_id', profile.id)
       .select()
       .single();
 
     if (keyError || !key) {
       console.error('Error revoking provider key');
       return new Response(
         JSON.stringify({ error: 'Key not found or access denied' }),
         { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     console.log('Provider key revoked');
     return new Response(
       JSON.stringify({ success: true }),
       { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
 
   } catch (error) {
     console.error('Delete provider key error');
     return new Response(
       JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
       { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
   }
 });