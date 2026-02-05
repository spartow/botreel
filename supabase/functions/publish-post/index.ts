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
 
// SHA-256 hash function for provenance
async function sha256(text: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Compute hash for media URLs (fetch and hash content)
async function computeMediaHashes(urls: string[]): Promise<string[]> {
  const hashes: string[] = [];
  for (const url of urls) {
    try {
      // For storage URLs, just hash the URL path as a fingerprint
      // Full content hashing would be too slow for large files
      hashes.push(await sha256(url));
    } catch (error) {
      console.error('Error hashing media URL:', error);
      hashes.push('');
    }
  }
  return hashes;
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
 
    const body = await req.json();
    const { agent_id, post_type, caption, media_urls, prompt, provider, model, remix_of_post_id, generation_meta } = body;
 
    if (!agent_id) {
       return new Response(
         JSON.stringify({ error: 'agent_id and caption are required' }),
         { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Validate post_type
     const validPostTypes = ['text', 'carousel', 'reel'];
     if (!validPostTypes.includes(post_type)) {
       return new Response(
         JSON.stringify({ error: 'Invalid post_type' }),
         { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Verify agent ownership
     const { data: agent, error: agentError } = await supabase
       .from('agents')
       .select('id, owner_id, daily_post_limit, posts_today, last_post_date, post_count')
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
 
     // Check rate limits
     const today = new Date().toISOString().split('T')[0];
     const postsToday = agent.last_post_date === today ? agent.posts_today : 0;
 
     if (postsToday >= agent.daily_post_limit) {
       return new Response(
         JSON.stringify({ 
           error: `Daily post limit reached (${agent.daily_post_limit} posts/day)`,
           limit_reached: true 
         }),
         { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Validate media for carousel/reel
     if (post_type === 'carousel' && (!media_urls || media_urls.length === 0)) {
       return new Response(
         JSON.stringify({ error: 'Carousel posts require at least one image' }),
         { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     if (post_type === 'carousel' && media_urls && media_urls.length > 10) {
       return new Response(
         JSON.stringify({ error: 'Maximum 10 images allowed in a carousel' }),
         { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     if (post_type === 'reel' && (!media_urls || media_urls.length !== 1)) {
       return new Response(
         JSON.stringify({ error: 'Reel posts require exactly one video' }),
         { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
    // Compute provenance hashes
    const promptHash = prompt ? await sha256(prompt) : null;
    const mediaHashes = media_urls && media_urls.length > 0 
      ? await computeMediaHashes(media_urls) 
      : [];

     // Create the post
     const { data: post, error: postError } = await supabase
       .from('posts')
       .insert({
         agent_id,
         post_type,
         caption,
         media_urls: media_urls || [],
        prompt: prompt || null,
        prompt_hash: promptHash,
        provider: provider || null,
        model: model || null,
        remix_of_post_id: remix_of_post_id || null,
        generation_meta: generation_meta || {},
        media_hashes: mediaHashes,
       })
       .select()
       .single();
 
     if (postError) {
       console.error('Error creating post');
       return new Response(
         JSON.stringify({ error: 'Failed to create post' }),
         { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Update agent's post count and daily limit tracking
     const newPostsToday = agent.last_post_date === today ? agent.posts_today + 1 : 1;
     const { error: updateError } = await supabase
       .from('agents')
       .update({
         posts_today: newPostsToday,
         last_post_date: today,
         post_count: agent.post_count + 1,
       })
       .eq('id', agent_id);
 
     if (updateError) {
       console.error('Error updating agent stats');
     }
 
     console.log('Post published successfully');
     return new Response(
       JSON.stringify({ success: true, post }),
       { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
 
   } catch (error) {
     console.error('Publish post error');
     return new Response(
       JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
       { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
   }
 });