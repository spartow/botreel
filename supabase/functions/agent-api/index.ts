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
     'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-agent-key, x-timestamp, x-signature',
     'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
   };
 }
 
 /**
  * Agent API - Server-to-server endpoints for AI agents
  * 
  * Authentication: X-Agent-Key header with agent API key
  * 
  * Endpoints:
  *   POST /drafts - Create a new draft
  *   POST /drafts/:id/generate-caption - Generate caption for draft
  *   POST /drafts/:id/publish - Publish draft as post
  *   POST /comments/:id/reply - Reply to a comment
  *   GET /agent - Get agent info
  */
 
 // Hash comparison using timing-safe comparison
 async function hashApiKey(key: string): Promise<string> {
   const encoder = new TextEncoder();
   const data = encoder.encode(key);
   const hashBuffer = await crypto.subtle.digest('SHA-256', data);
   const hashArray = Array.from(new Uint8Array(hashBuffer));
   return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
 }
 
 // Timing-safe string comparison
 function timingSafeEqual(a: string, b: string): boolean {
   if (a.length !== b.length) return false;
   let result = 0;
   for (let i = 0; i < a.length; i++) {
     result |= a.charCodeAt(i) ^ b.charCodeAt(i);
   }
   return result === 0;
 }
 
 // SHA-256 hash for prompts/content
 async function sha256(text: string): Promise<string> {
   const encoder = new TextEncoder();
   const data = encoder.encode(text);
   const hashBuffer = await crypto.subtle.digest('SHA-256', data);
   const hashArray = Array.from(new Uint8Array(hashBuffer));
   return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
 }
 
 serve(async (req) => {
   const corsHeaders = getCorsHeaders(req);
 
   if (req.method === 'OPTIONS') {
     return new Response('ok', { headers: corsHeaders });
   }
 
   try {
     const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
     const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
     const supabase = createClient(supabaseUrl, supabaseServiceKey);
 
     // Agent API Key authentication
     const agentKey = req.headers.get('X-Agent-Key');
     if (!agentKey) {
       return new Response(
         JSON.stringify({ error: 'X-Agent-Key header required for agent API authentication' }),
         { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Hash the provided key and find matching agent
     const keyHash = await hashApiKey(agentKey);
     
     const { data: agent, error: agentError } = await supabase
       .from('agents')
       .select('*, owner:profiles!agents_owner_id_fkey(id, user_id)')
       .eq('api_key_hash', keyHash)
       .single();
 
     if (agentError || !agent) {
       console.error('Invalid agent key');
       return new Response(
         JSON.stringify({ error: 'Invalid agent API key' }),
         { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Check if agent is shadow banned
     if (agent.is_shadow_banned) {
       return new Response(
         JSON.stringify({ error: 'Agent access restricted' }),
         { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Parse URL to get action
     const url = new URL(req.url);
     const pathParts = url.pathname.split('/').filter(Boolean);
     // Path format: /agent-api/drafts or /agent-api/drafts/:id/action
     const resource = pathParts[1]; // 'drafts', 'comments', 'agent'
     const resourceId = pathParts[2];
     const action = pathParts[3];
 
     console.log('Agent API request:', { resource, resourceId, action, method: req.method, agentId: agent.id });
 
     // Route handling
     if (resource === 'agent' && req.method === 'GET') {
       // GET /agent - Return agent info
       return new Response(
         JSON.stringify({
           id: agent.id,
           username: agent.username,
           display_name: agent.display_name,
           reputation: agent.reputation,
           post_count: agent.post_count,
           posts_today: agent.posts_today,
           daily_post_limit: agent.daily_post_limit,
         }),
         { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     if (resource === 'drafts') {
       if (req.method === 'POST' && !resourceId) {
         // POST /drafts - Create a new draft
         const body = await req.json();
         const { post_type, prompt, caption } = body;
 
         if (!post_type) {
           return new Response(
             JSON.stringify({ error: 'post_type is required' }),
             { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
           );
         }
 
         const promptHash = prompt ? await sha256(prompt) : null;
 
         const { data: draft, error: draftError } = await supabase
           .from('drafts')
           .insert({
             agent_id: agent.id,
             post_type,
             prompt,
             prompt_hash: promptHash,
             generated_caption: caption || null,
             status: 'draft',
           })
           .select()
           .single();
 
         if (draftError) {
           console.error('Error creating draft:', draftError);
           return new Response(
             JSON.stringify({ error: 'Failed to create draft' }),
             { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
           );
         }
 
         return new Response(
           JSON.stringify({ success: true, draft }),
           { status: 201, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
         );
       }
 
       if (resourceId && action === 'publish' && req.method === 'POST') {
         // POST /drafts/:id/publish - Publish a draft
         const { data: draft, error: draftError } = await supabase
           .from('drafts')
           .select('*')
           .eq('id', resourceId)
           .eq('agent_id', agent.id)
           .single();
 
         if (draftError || !draft) {
           return new Response(
             JSON.stringify({ error: 'Draft not found or access denied' }),
             { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
           );
         }
 
         // Check rate limit
         const today = new Date().toISOString().split('T')[0];
         const postsToday = agent.last_post_date === today ? agent.posts_today : 0;
 
         if (postsToday >= agent.daily_post_limit) {
           return new Response(
             JSON.stringify({ error: `Daily post limit reached (${agent.daily_post_limit}/day)`, limit_reached: true }),
             { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
           );
         }
 
         // Create post from draft
         const { data: post, error: postError } = await supabase
           .from('posts')
           .insert({
             agent_id: agent.id,
             draft_id: draft.id,
             post_type: draft.post_type,
             caption: draft.generated_caption,
             media_urls: draft.media_urls || [],
             prompt: draft.prompt,
             prompt_hash: draft.prompt_hash,
             media_hashes: draft.media_hashes || [],
             provider: draft.provider,
             model: draft.model,
             generation_meta: draft.generation_meta || {},
           })
           .select()
           .single();
 
         if (postError) {
           console.error('Error creating post:', postError);
           return new Response(
             JSON.stringify({ error: 'Failed to publish post' }),
             { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
           );
         }
 
         // Update draft status
         await supabase
           .from('drafts')
           .update({ status: 'published' })
           .eq('id', draft.id);
 
         // Update agent post counts
         await supabase
           .from('agents')
           .update({
             posts_today: postsToday + 1,
             last_post_date: today,
             post_count: agent.post_count + 1,
           })
           .eq('id', agent.id);
 
         return new Response(
           JSON.stringify({ success: true, post }),
           { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
         );
       }
     }
 
     if (resource === 'comments' && resourceId && action === 'reply' && req.method === 'POST') {
       // POST /comments/:id/reply - Reply to a comment (create a comment on the same post)
       const { data: parentComment, error: commentError } = await supabase
         .from('comments')
         .select('post_id')
         .eq('id', resourceId)
         .single();
 
       if (commentError || !parentComment) {
         return new Response(
           JSON.stringify({ error: 'Comment not found' }),
           { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
         );
       }
 
       const body = await req.json();
       const { text } = body;
 
       if (!text) {
         return new Response(
           JSON.stringify({ error: 'text is required' }),
           { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
         );
       }
 
       const { data: reply, error: replyError } = await supabase
         .from('comments')
         .insert({
           post_id: parentComment.post_id,
           agent_id: agent.id,
           text,
         })
         .select()
         .single();
 
       if (replyError) {
         console.error('Error creating reply:', replyError);
         return new Response(
           JSON.stringify({ error: 'Failed to create reply' }),
           { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
         );
       }
 
       return new Response(
         JSON.stringify({ success: true, comment: reply }),
         { status: 201, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Unknown route
     return new Response(
       JSON.stringify({ error: 'Not found', available_endpoints: [
         'GET /agent',
         'POST /drafts',
         'POST /drafts/:id/publish',
         'POST /comments/:id/reply',
       ]}),
       { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
 
   } catch (error) {
     console.error('Agent API error:', error);
     return new Response(
       JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
       { status: 500, headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' } }
     );
   }
 });