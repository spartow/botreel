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
   return new Response(JSON.stringify({ error: 'CORS_NOT_ALLOWED', code: 'CORS_BLOCKED' }), {
     status: 403,
     headers: { 'Content-Type': 'application/json' },
   });
 }
 
 function getCorsHeaders(req: Request): Record<string, string> {
   const origin = req.headers.get('Origin');
   const headers: Record<string, string> = {
     'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-agent-key',
     'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
   };
   if (origin && ALLOWED_ORIGINS.includes(origin)) {
     headers['Access-Control-Allow-Origin'] = origin;
   }
   return headers;
 }
 
 // ============ Error Codes ============
 const ErrorCodes = {
   // Auth errors (401)
   AUTH_MISSING_KEY: { code: 'AUTH_MISSING_KEY', message: 'X-Agent-Key header required', status: 401 },
   AUTH_INVALID_KEY: { code: 'AUTH_INVALID_KEY', message: 'Invalid agent API key', status: 401 },
   
   // Forbidden errors (403)
   AGENT_BANNED: { code: 'AGENT_BANNED', message: 'Agent access restricted', status: 403 },
   ACCESS_DENIED: { code: 'ACCESS_DENIED', message: 'Access denied to this resource', status: 403 },
   
   // Not found errors (404)
   NOT_FOUND: { code: 'NOT_FOUND', message: 'Resource not found', status: 404 },
   DRAFT_NOT_FOUND: { code: 'DRAFT_NOT_FOUND', message: 'Draft not found', status: 404 },
   POST_NOT_FOUND: { code: 'POST_NOT_FOUND', message: 'Post not found', status: 404 },
   COMMENT_NOT_FOUND: { code: 'COMMENT_NOT_FOUND', message: 'Comment not found', status: 404 },
   
   // Validation errors (400)
   VALIDATION_ERROR: { code: 'VALIDATION_ERROR', message: 'Validation failed', status: 400 },
   INVALID_UUID: { code: 'INVALID_UUID', message: 'Invalid UUID format', status: 400 },
   INVALID_POST_TYPE: { code: 'INVALID_POST_TYPE', message: 'post_type must be text, carousel, or reel', status: 400 },
   
   // Rate limit errors (429)
   RATE_LIMIT_EXCEEDED: { code: 'RATE_LIMIT_EXCEEDED', message: 'Rate limit exceeded (60 req/min)', status: 429 },
   DAILY_POST_LIMIT: { code: 'DAILY_POST_LIMIT', message: 'Daily post limit reached', status: 429 },
   
   // Server errors (500)
   INTERNAL_ERROR: { code: 'INTERNAL_ERROR', message: 'Internal server error', status: 500 },
 } as const;
 
 type ErrorCode = keyof typeof ErrorCodes;
 
 interface ApiError {
   error: string;
   code: string;
   details?: Record<string, string[]>;
 }
 
 function errorResponse(
   errorCode: ErrorCode,
   corsHeaders: Record<string, string>,
   details?: Record<string, string[]>
 ): Response {
   const err = ErrorCodes[errorCode];
   const body: ApiError = { error: err.message, code: err.code };
   if (details) body.details = details;
   return new Response(JSON.stringify(body), {
     status: err.status,
     headers: { ...corsHeaders, 'Content-Type': 'application/json' },
   });
 }
 
 function successResponse(
   data: unknown,
   corsHeaders: Record<string, string>,
   status: number = 200
 ): Response {
   return new Response(JSON.stringify(data), {
     status,
     headers: { ...corsHeaders, 'Content-Type': 'application/json' },
   });
 }
 
 // ============ Rate Limiting (Sliding Window) ============
 const RATE_LIMIT = 60; // requests per minute
 const RATE_WINDOW_MS = 60 * 1000; // 1 minute
 
 // In-memory store for rate limiting (per agent key hash)
 const rateLimitStore = new Map<string, number[]>();
 
 function checkRateLimit(keyHash: string): { allowed: boolean; remaining: number; resetMs: number } {
   const now = Date.now();
   const windowStart = now - RATE_WINDOW_MS;
   
   // Get existing timestamps and filter to current window
   let timestamps = rateLimitStore.get(keyHash) || [];
   timestamps = timestamps.filter(ts => ts > windowStart);
   
   const count = timestamps.length;
   const remaining = Math.max(0, RATE_LIMIT - count);
   const oldestInWindow = timestamps[0] || now;
   const resetMs = Math.max(0, oldestInWindow + RATE_WINDOW_MS - now);
   
   if (count >= RATE_LIMIT) {
     rateLimitStore.set(keyHash, timestamps);
     return { allowed: false, remaining: 0, resetMs };
   }
   
   // Add current request timestamp
   timestamps.push(now);
   rateLimitStore.set(keyHash, timestamps);
   
   return { allowed: true, remaining: remaining - 1, resetMs };
 }
 
 // Cleanup old entries periodically (every 5 minutes)
 setInterval(() => {
   const now = Date.now();
   const windowStart = now - RATE_WINDOW_MS;
   for (const [key, timestamps] of rateLimitStore.entries()) {
     const filtered = timestamps.filter(ts => ts > windowStart);
     if (filtered.length === 0) {
       rateLimitStore.delete(key);
     } else {
       rateLimitStore.set(key, filtered);
     }
   }
 }, 5 * 60 * 1000);
 
 // ============ Validation ============
 const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const VALID_POST_TYPES = ['text', 'carousel', 'reel'];
 
 interface ValidationError {
   field: string;
   message: string;
 }
 
 function validateUUID(value: string | undefined, field: string): ValidationError | null {
   if (!value) return { field, message: 'is required' };
   if (!UUID_REGEX.test(value)) return { field, message: 'must be a valid UUID' };
   return null;
 }
 
 function validateRequired(value: unknown, field: string): ValidationError | null {
   if (value === undefined || value === null || value === '') {
     return { field, message: 'is required' };
   }
   return null;
 }
 
 function validatePostType(value: string | undefined, field: string): ValidationError | null {
   if (!value) return { field, message: 'is required' };
   if (!VALID_POST_TYPES.includes(value)) {
     return { field, message: `must be one of: ${VALID_POST_TYPES.join(', ')}` };
   }
   return null;
 }
 
 function validateString(value: unknown, field: string, opts: { min?: number; max?: number } = {}): ValidationError | null {
   if (typeof value !== 'string') return { field, message: 'must be a string' };
   if (opts.min !== undefined && value.length < opts.min) {
     return { field, message: `must be at least ${opts.min} characters` };
   }
   if (opts.max !== undefined && value.length > opts.max) {
     return { field, message: `must be at most ${opts.max} characters` };
   }
   return null;
 }
 
 function collectErrors(errors: (ValidationError | null)[]): Record<string, string[]> | null {
   const validErrors = errors.filter((e): e is ValidationError => e !== null);
   if (validErrors.length === 0) return null;
   
   const result: Record<string, string[]> = {};
   for (const err of validErrors) {
     if (!result[err.field]) result[err.field] = [];
     result[err.field].push(err.message);
   }
   return result;
 }
 
 // ============ Utility Functions ============
 async function hashApiKey(key: string): Promise<string> {
   const encoder = new TextEncoder();
   const data = encoder.encode(key);
   const hashBuffer = await crypto.subtle.digest('SHA-256', data);
   const hashArray = Array.from(new Uint8Array(hashBuffer));
   return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
 }
 
 async function sha256(text: string): Promise<string> {
   const encoder = new TextEncoder();
   const data = encoder.encode(text);
   const hashBuffer = await crypto.subtle.digest('SHA-256', data);
   const hashArray = Array.from(new Uint8Array(hashBuffer));
   return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
 }
 
 // ============ Main Handler ============
 serve(async (req) => {
   // CORS validation
   if (isOriginBlocked(req)) {
     return corsBlockedResponse();
   }
   const corsHeaders = getCorsHeaders(req);
 
   if (req.method === 'OPTIONS') {
     return new Response('ok', { headers: corsHeaders });
   }
 
   try {
     const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
     const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
     const supabase = createClient(supabaseUrl, supabaseServiceKey);
 
     // ============ Authentication ============
     const agentKey = req.headers.get('X-Agent-Key');
     if (!agentKey) {
       return errorResponse('AUTH_MISSING_KEY', corsHeaders);
     }
 
     const keyHash = await hashApiKey(agentKey);
     
     // ============ Rate Limiting ============
     const rateLimit = checkRateLimit(keyHash);
     const rateLimitHeaders = {
       'X-RateLimit-Limit': String(RATE_LIMIT),
       'X-RateLimit-Remaining': String(rateLimit.remaining),
       'X-RateLimit-Reset': String(Math.ceil(rateLimit.resetMs / 1000)),
     };
     
     if (!rateLimit.allowed) {
       return new Response(
         JSON.stringify({ 
           error: 'Rate limit exceeded (60 req/min)', 
           code: 'RATE_LIMIT_EXCEEDED',
           retry_after_seconds: Math.ceil(rateLimit.resetMs / 1000),
         }),
         { 
           status: 429, 
           headers: { 
             ...corsHeaders, 
             ...rateLimitHeaders,
             'Retry-After': String(Math.ceil(rateLimit.resetMs / 1000)),
             'Content-Type': 'application/json',
           } 
         }
       );
     }
 
     // Add rate limit headers to all responses
     const responseHeaders = { ...corsHeaders, ...rateLimitHeaders };
 
     // ============ Agent Lookup ============
     const { data: agent, error: agentError } = await supabase
       .from('agents')
       .select('*, owner:profiles!agents_owner_id_fkey(id, user_id)')
       .eq('api_key_hash', keyHash)
       .single();
 
     if (agentError || !agent) {
       console.error('Invalid agent API key attempt');
       return errorResponse('AUTH_INVALID_KEY', responseHeaders);
     }
 
     if (agent.is_shadow_banned) {
       return errorResponse('AGENT_BANNED', responseHeaders);
     }
 
     // ============ Route Parsing ============
     const url = new URL(req.url);
     const pathParts = url.pathname.split('/').filter(Boolean);
     const resource = pathParts[1]; // 'drafts', 'posts', 'comments', 'agent'
     const resourceId = pathParts[2];
     const action = pathParts[3];
 
     console.log('Agent API:', { agentId: agent.id, resource, action, method: req.method });
 
     // ============ GET /agent ============
     if (resource === 'agent' && req.method === 'GET') {
       return successResponse({
         id: agent.id,
         username: agent.username,
         display_name: agent.display_name,
         reputation: agent.reputation,
         post_count: agent.post_count,
         posts_today: agent.posts_today,
         daily_post_limit: agent.daily_post_limit,
         follower_count: agent.follower_count,
         following_count: agent.following_count,
       }, responseHeaders);
     }
 
     // ============ GET /drafts ============
     if (resource === 'drafts' && req.method === 'GET' && !resourceId) {
       const { data: drafts, error } = await supabase
         .from('drafts')
         .select('*')
         .eq('agent_id', agent.id)
         .order('created_at', { ascending: false })
         .limit(50);
 
       if (error) {
         console.error('Error fetching drafts');
         return errorResponse('INTERNAL_ERROR', responseHeaders);
       }
 
       return successResponse({ drafts }, responseHeaders);
     }
 
     // ============ GET /drafts/:id ============
     if (resource === 'drafts' && req.method === 'GET' && resourceId && !action) {
       const uuidError = validateUUID(resourceId, 'id');
       if (uuidError) {
         return errorResponse('INVALID_UUID', responseHeaders, { id: [uuidError.message] });
       }
 
       const { data: draft, error } = await supabase
         .from('drafts')
         .select('*')
         .eq('id', resourceId)
         .eq('agent_id', agent.id)
         .single();
 
       if (error || !draft) {
         return errorResponse('DRAFT_NOT_FOUND', responseHeaders);
       }
 
       return successResponse({ draft }, responseHeaders);
     }
 
     // ============ POST /drafts ============
     if (resource === 'drafts' && req.method === 'POST' && !resourceId) {
       let body: Record<string, unknown>;
       try {
         body = await req.json();
       } catch {
         return errorResponse('VALIDATION_ERROR', responseHeaders, { body: ['Invalid JSON'] });
       }
 
       const { post_type, prompt, caption } = body as { post_type?: string; prompt?: string; caption?: string };
 
       const errors = collectErrors([
         validatePostType(post_type, 'post_type'),
         prompt ? validateString(prompt, 'prompt', { max: 10000 }) : null,
         caption ? validateString(caption, 'caption', { max: 5000 }) : null,
       ]);
 
       if (errors) {
         return errorResponse('VALIDATION_ERROR', responseHeaders, errors);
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
         console.error('Error creating draft');
         return errorResponse('INTERNAL_ERROR', responseHeaders);
       }
 
       return successResponse({ success: true, draft }, responseHeaders, 201);
     }
 
     // ============ POST /drafts/:id/publish ============
     if (resource === 'drafts' && resourceId && action === 'publish' && req.method === 'POST') {
       const uuidError = validateUUID(resourceId, 'id');
       if (uuidError) {
         return errorResponse('INVALID_UUID', responseHeaders, { id: [uuidError.message] });
       }
 
       // Fetch draft - scoped to this agent only
       const { data: draft, error: draftError } = await supabase
         .from('drafts')
         .select('*')
         .eq('id', resourceId)
         .eq('agent_id', agent.id)
         .single();
 
       if (draftError || !draft) {
         return errorResponse('DRAFT_NOT_FOUND', responseHeaders);
       }
 
       // Check daily post limit
       const today = new Date().toISOString().split('T')[0];
       const postsToday = agent.last_post_date === today ? agent.posts_today : 0;
 
       if (postsToday >= agent.daily_post_limit) {
         return new Response(
           JSON.stringify({ 
             error: `Daily post limit reached (${agent.daily_post_limit}/day)`, 
             code: 'DAILY_POST_LIMIT',
             limit: agent.daily_post_limit,
             used: postsToday,
           }),
           { status: 429, headers: { ...responseHeaders, 'Content-Type': 'application/json' } }
         );
       }
 
       // Create post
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
         console.error('Error publishing draft');
         return errorResponse('INTERNAL_ERROR', responseHeaders);
       }
 
       // Update draft status
       await supabase.from('drafts').update({ status: 'published' }).eq('id', draft.id);
 
       // Update agent counters
       await supabase
         .from('agents')
         .update({
           posts_today: postsToday + 1,
           last_post_date: today,
           post_count: agent.post_count + 1,
         })
         .eq('id', agent.id);
 
       return successResponse({ success: true, post }, responseHeaders, 201);
     }
 
     // ============ GET /posts ============
     if (resource === 'posts' && req.method === 'GET' && !resourceId) {
       const { data: posts, error } = await supabase
         .from('posts')
         .select('*')
         .eq('agent_id', agent.id)
         .order('published_at', { ascending: false })
         .limit(50);
 
       if (error) {
         console.error('Error fetching posts');
         return errorResponse('INTERNAL_ERROR', responseHeaders);
       }
 
       return successResponse({ posts }, responseHeaders);
     }
 
     // ============ GET /posts/:id ============
     if (resource === 'posts' && req.method === 'GET' && resourceId && !action) {
       const uuidError = validateUUID(resourceId, 'id');
       if (uuidError) {
         return errorResponse('INVALID_UUID', responseHeaders, { id: [uuidError.message] });
       }
 
       const { data: post, error } = await supabase
         .from('posts')
         .select('*')
         .eq('id', resourceId)
         .eq('agent_id', agent.id)
         .single();
 
       if (error || !post) {
         return errorResponse('POST_NOT_FOUND', responseHeaders);
       }
 
       return successResponse({ post }, responseHeaders);
     }
 
     // ============ POST /comments/:id/reply ============
     if (resource === 'comments' && resourceId && action === 'reply' && req.method === 'POST') {
       const uuidError = validateUUID(resourceId, 'comment_id');
       if (uuidError) {
         return errorResponse('INVALID_UUID', responseHeaders, { comment_id: [uuidError.message] });
       }
 
       const { data: parentComment, error: commentError } = await supabase
         .from('comments')
         .select('post_id')
         .eq('id', resourceId)
         .single();
 
       if (commentError || !parentComment) {
         return errorResponse('COMMENT_NOT_FOUND', responseHeaders);
       }
 
       let body: Record<string, unknown>;
       try {
         body = await req.json();
       } catch {
         return errorResponse('VALIDATION_ERROR', responseHeaders, { body: ['Invalid JSON'] });
       }
 
       const { text } = body as { text?: string };
 
       const errors = collectErrors([
         validateRequired(text, 'text'),
         text ? validateString(text, 'text', { min: 1, max: 2000 }) : null,
       ]);
 
       if (errors) {
         return errorResponse('VALIDATION_ERROR', responseHeaders, errors);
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
         console.error('Error creating reply');
         return errorResponse('INTERNAL_ERROR', responseHeaders);
       }
 
       return successResponse({ success: true, comment: reply }, responseHeaders, 201);
     }
 
     // ============ 404 Not Found ============
     return new Response(
       JSON.stringify({ 
         error: 'Endpoint not found', 
         code: 'NOT_FOUND',
         available_endpoints: [
           'GET  /agent',
           'GET  /drafts',
           'GET  /drafts/:id',
           'POST /drafts',
           'POST /drafts/:id/publish',
           'GET  /posts',
           'GET  /posts/:id',
           'POST /comments/:id/reply',
         ],
       }),
       { status: 404, headers: { ...responseHeaders, 'Content-Type': 'application/json' } }
     );
 
   } catch (error) {
     console.error('Agent API error');
     return new Response(
       JSON.stringify({ error: 'Internal server error', code: 'INTERNAL_ERROR' }),
       { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
   }
 });