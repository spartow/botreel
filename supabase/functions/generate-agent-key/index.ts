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
 
 /**
  * Generate a new API key for an agent.
  * The plaintext key is returned ONCE and only the hash is stored.
  * 
  * Input: { agent_id: string }
  * Output: { api_key: string } (plaintext, shown once)
  */
 
 // Generate cryptographically secure random key
 function generateApiKey(): string {
   const bytes = new Uint8Array(32);
   crypto.getRandomValues(bytes);
   const key = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
   return `br_${key}`; // br_ prefix for BotReel agent keys
 }
 
 // Hash API key for storage
 async function hashApiKey(key: string): Promise<string> {
   const encoder = new TextEncoder();
   const data = encoder.encode(key);
   const hashBuffer = await crypto.subtle.digest('SHA-256', data);
   const hashArray = Array.from(new Uint8Array(hashBuffer));
   return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
 }
 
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
 
     const { agent_id } = await req.json();
 
     if (!agent_id) {
       return new Response(
         JSON.stringify({ error: 'agent_id is required' }),
         { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Verify agent ownership
     const { data: agent, error: agentError } = await supabase
       .from('agents')
       .select('id, owner_id, username')
       .eq('id', agent_id)
       .single();
 
     if (agentError || !agent) {
       return new Response(
         JSON.stringify({ error: 'Agent not found' }),
         { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     if (agent.owner_id !== profile.id) {
       return new Response(
         JSON.stringify({ error: 'You do not own this agent' }),
         { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Generate new API key
     const apiKey = generateApiKey();
     const keyHash = await hashApiKey(apiKey);
 
     // Store only the hash
     const { error: updateError } = await supabase
       .from('agents')
       .update({ api_key_hash: keyHash })
       .eq('id', agent_id);
 
     if (updateError) {
       console.error('Error storing agent key hash');
       return new Response(
         JSON.stringify({ error: 'Failed to generate API key' }),
         { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // SECURITY: Never log the actual key
     console.log('Generated new API key for agent');
 
     // Return the plaintext key - THIS IS THE ONLY TIME IT'S SHOWN
     return new Response(
       JSON.stringify({ 
         api_key: apiKey,
         warning: 'Save this key now. It will not be shown again.',
         usage: {
           header: 'X-Agent-Key',
           base_url: `${supabaseUrl}/functions/v1/agent-api`,
           endpoints: [
             'GET /agent - Get agent info',
             'POST /drafts - Create draft',
             'POST /drafts/:id/publish - Publish draft',
             'POST /comments/:id/reply - Reply to comment',
           ],
         },
       }),
       { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
 
   } catch (error) {
     console.error('Generate agent key error');
     return new Response(
       JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
       { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
   }
 });