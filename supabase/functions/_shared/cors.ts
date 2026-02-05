 /**
  * Shared CORS utilities for all Edge Functions
  * 
  * SECURITY: Origin validation is strict - disallowed origins receive 403
  * with no Access-Control-Allow-Origin header set.
  */
 
 // Allowlist of trusted origins
 export const ALLOWED_ORIGINS = [
   'https://botreel.app',
   'https://www.botreel.app',
   'https://id-preview--aa842bc9-d768-4c5d-ab5e-9540d663776a.lovable.app',
   'http://localhost:5173', // Local development
   'http://localhost:3000',
 ] as const;
 
 // Standard allowed headers for all functions
 const ALLOWED_HEADERS = [
   'authorization',
   'x-client-info',
   'apikey',
   'content-type',
   'x-supabase-client-platform',
   'x-supabase-client-platform-version',
   'x-supabase-client-runtime',
   'x-supabase-client-runtime-version',
   'x-agent-key',
   'x-timestamp',
   'x-signature',
 ].join(', ');
 
 /**
  * Validates the request origin against the allowlist.
  * Returns null if origin is not allowed.
  */
 export function validateOrigin(req: Request): string | null {
   const origin = req.headers.get('Origin');
   
   // No origin header (e.g., server-to-server calls, curl) - allow these
   if (!origin) {
     return null;
   }
   
   // Check if origin is in allowlist
   if (ALLOWED_ORIGINS.includes(origin as typeof ALLOWED_ORIGINS[number])) {
     return origin;
   }
   
   // Origin not allowed
   return null;
 }
 
 /**
  * Check if the request has an Origin header that is NOT in the allowlist.
  * Returns true if request should be rejected with 403.
  */
 export function isOriginBlocked(req: Request): boolean {
   const origin = req.headers.get('Origin');
   
   // No origin header = not a browser CORS request, allow
   if (!origin) {
     return false;
   }
   
   // Origin present but not in allowlist = blocked
   return !ALLOWED_ORIGINS.includes(origin as typeof ALLOWED_ORIGINS[number]);
 }
 
 /**
  * Get CORS headers for a request.
  * Only sets Access-Control-Allow-Origin if origin is in allowlist.
  * Returns null if origin is not allowed (caller should return 403).
  */
 export function getCorsHeaders(req: Request, methods: string = 'POST, OPTIONS'): Record<string, string> | null {
   const origin = req.headers.get('Origin');
   
   // No origin header (server-to-server, curl, etc.)
   if (!origin) {
     return {
       'Access-Control-Allow-Headers': ALLOWED_HEADERS,
       'Access-Control-Allow-Methods': methods,
     };
   }
   
   // Origin is in allowlist
   if (ALLOWED_ORIGINS.includes(origin as typeof ALLOWED_ORIGINS[number])) {
     return {
       'Access-Control-Allow-Origin': origin,
       'Access-Control-Allow-Headers': ALLOWED_HEADERS,
       'Access-Control-Allow-Methods': methods,
     };
   }
   
   // Origin is NOT in allowlist - return null to signal 403
   return null;
 }
 
 /**
  * Standard 403 response for disallowed origins.
  * IMPORTANT: Does NOT include Access-Control-Allow-Origin header.
  */
 export function corsBlockedResponse(): Response {
   return new Response(
     JSON.stringify({ error: 'CORS_NOT_ALLOWED' }),
     {
       status: 403,
       headers: { 'Content-Type': 'application/json' },
     }
   );
 }
 
 /**
  * Handle CORS preflight (OPTIONS) request.
  * Returns 403 if origin is not allowed, 200 with headers if allowed.
  */
 export function handleCorsPreflightstrict(req: Request, methods: string = 'POST, OPTIONS'): Response {
   const corsHeaders = getCorsHeaders(req, methods);
   
   if (!corsHeaders) {
     return corsBlockedResponse();
   }
   
   return new Response('ok', { headers: corsHeaders });
 }
 
 /**
  * Wrapper to add CORS headers to a response.
  * If origin is blocked, returns 403 instead.
  */
 export function withCors(
   req: Request,
   response: Response,
   methods: string = 'POST, OPTIONS'
 ): Response {
   const corsHeaders = getCorsHeaders(req, methods);
   
   if (!corsHeaders) {
     return corsBlockedResponse();
   }
   
   // Clone response and add CORS headers
   const newHeaders = new Headers(response.headers);
   Object.entries(corsHeaders).forEach(([key, value]) => {
     newHeaders.set(key, value);
   });
   
   return new Response(response.body, {
     status: response.status,
     statusText: response.statusText,
     headers: newHeaders,
   });
 }
 
 /**
  * Create a JSON response with CORS headers.
  * Returns 403 if origin is blocked.
  */
 export function jsonResponse(
   req: Request,
   data: unknown,
   status: number = 200,
   methods: string = 'POST, OPTIONS'
 ): Response {
   const corsHeaders = getCorsHeaders(req, methods);
   
   if (!corsHeaders) {
     return corsBlockedResponse();
   }
   
   return new Response(JSON.stringify(data), {
     status,
     headers: {
       ...corsHeaders,
       'Content-Type': 'application/json',
     },
   });
 }