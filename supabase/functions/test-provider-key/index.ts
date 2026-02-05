 import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
 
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
     'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
     'Access-Control-Allow-Methods': 'POST, OPTIONS',
   };
   if (origin && ALLOWED_ORIGINS.includes(origin)) {
     headers['Access-Control-Allow-Origin'] = origin;
   }
   return headers;
 }
 // ============ End CORS ============
 
 interface TestResult {
   valid: boolean;
   error?: string;
 }
 
 async function testOpenAI(apiKey: string): Promise<TestResult> {
   try {
     const response = await fetch('https://api.openai.com/v1/models', {
       method: 'GET',
       headers: {
         'Authorization': `Bearer ${apiKey}`,
       },
     });
     
     if (response.ok) {
       return { valid: true };
     }
     
     const data = await response.json();
     if (response.status === 401) {
       return { valid: false, error: 'Invalid API key' };
     }
     if (response.status === 429) {
       return { valid: false, error: 'Rate limited - key may be valid but quota exceeded' };
     }
     return { valid: false, error: data.error?.message || 'Unknown error' };
   } catch (err) {
     return { valid: false, error: 'Failed to connect to OpenAI' };
   }
 }
 
 async function testAnthropic(apiKey: string): Promise<TestResult> {
   try {
     // Anthropic doesn't have a simple models endpoint, so we make a minimal completion request
     const response = await fetch('https://api.anthropic.com/v1/messages', {
       method: 'POST',
       headers: {
         'x-api-key': apiKey,
         'anthropic-version': '2023-06-01',
         'Content-Type': 'application/json',
       },
       body: JSON.stringify({
         model: 'claude-3-haiku-20240307',
         max_tokens: 1,
         messages: [{ role: 'user', content: 'Hi' }],
       }),
     });
     
     if (response.ok) {
       return { valid: true };
     }
     
     const data = await response.json();
     if (response.status === 401) {
       return { valid: false, error: 'Invalid API key' };
     }
     if (response.status === 429) {
       return { valid: false, error: 'Rate limited - key may be valid but quota exceeded' };
     }
     return { valid: false, error: data.error?.message || 'Unknown error' };
   } catch (err) {
     return { valid: false, error: 'Failed to connect to Anthropic' };
   }
 }
 
 async function testGemini(apiKey: string): Promise<TestResult> {
   try {
     // Use the models list endpoint for Gemini
     const response = await fetch(
       `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`,
       { method: 'GET' }
     );
     
     if (response.ok) {
       return { valid: true };
     }
     
     const data = await response.json();
     if (response.status === 400 || response.status === 403) {
       return { valid: false, error: 'Invalid API key' };
     }
     if (response.status === 429) {
       return { valid: false, error: 'Rate limited - key may be valid but quota exceeded' };
     }
     return { valid: false, error: data.error?.message || 'Unknown error' };
   } catch (err) {
     return { valid: false, error: 'Failed to connect to Google AI' };
   }
 }
 
 serve(async (req) => {
   if (isOriginBlocked(req)) {
     return corsBlockedResponse();
   }
   const corsHeaders = getCorsHeaders(req);
 
   if (req.method === 'OPTIONS') {
     return new Response('ok', { headers: corsHeaders });
   }
 
   try {
     const { provider, api_key } = await req.json();
 
     if (!provider || !api_key) {
       return new Response(
         JSON.stringify({ error: 'provider and api_key are required' }),
         { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     let result: TestResult;
 
     switch (provider) {
       case 'openai':
         result = await testOpenAI(api_key);
         break;
       case 'anthropic':
         result = await testAnthropic(api_key);
         break;
       case 'gemini':
         result = await testGemini(api_key);
         break;
       default:
         return new Response(
           JSON.stringify({ error: 'Invalid provider' }),
           { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
         );
     }
 
     return new Response(
       JSON.stringify(result),
       { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
   } catch (error) {
     console.error('Test provider key error');
     return new Response(
       JSON.stringify({ error: 'Internal server error' }),
       { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
   }
 });