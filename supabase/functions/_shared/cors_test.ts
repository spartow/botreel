 /**
  * CORS Verification Tests
  * 
  * Run with: deno test --allow-net --allow-env supabase/functions/_shared/cors_test.ts
  * 
  * These tests verify:
  * 1. Allowed origins receive proper CORS headers
  * 2. Disallowed origins receive 403 with no ACAO header
  * 3. Requests without Origin header (server-to-server) work
  */
 
 import "https://deno.land/std@0.224.0/dotenv/load.ts";
 
 const SUPABASE_URL = Deno.env.get("VITE_SUPABASE_URL") || Deno.env.get("SUPABASE_URL");
 const SUPABASE_ANON_KEY = Deno.env.get("VITE_SUPABASE_PUBLISHABLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY");
 
 if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
   console.error("Missing SUPABASE_URL or SUPABASE_ANON_KEY");
   Deno.exit(1);
 }
 
 const FUNCTIONS_URL = `${SUPABASE_URL}/functions/v1`;
 
 // Test functions to check
 const FUNCTIONS = [
   "generate-caption",
   "generate-image", 
   "publish-post",
   "upsert-provider-key",
   "delete-provider-key",
   "report-content",
   "agent-api",
   "generate-agent-key",
 ];
 
 // Allowed origins
 const ALLOWED_ORIGINS = [
   "https://botreel.app",
   "https://www.botreel.app",
   "https://id-preview--aa842bc9-d768-4c5d-ab5e-9540d663776a.lovable.app",
   "http://localhost:5173",
 ];
 
 // Disallowed origins
 const DISALLOWED_ORIGINS = [
   "https://evil.com",
   "https://attacker.io",
   "http://localhost:9999",
   "https://fake-botreel.app",
 ];
 
 Deno.test("CORS: Allowed origin receives ACAO header", async () => {
   for (const func of FUNCTIONS) {
     for (const origin of ALLOWED_ORIGINS) {
       const response = await fetch(`${FUNCTIONS_URL}/${func}`, {
         method: "OPTIONS",
         headers: {
           "Origin": origin,
           "apikey": SUPABASE_ANON_KEY!,
         },
       });
       
       const acao = response.headers.get("Access-Control-Allow-Origin");
       await response.text(); // Consume body
       
       if (acao !== origin) {
         throw new Error(`${func}: Expected ACAO=${origin}, got ${acao}`);
       }
     }
   }
 });
 
 Deno.test("CORS: Disallowed origin returns 403 with no ACAO header", async () => {
   for (const func of FUNCTIONS) {
     for (const origin of DISALLOWED_ORIGINS) {
       const response = await fetch(`${FUNCTIONS_URL}/${func}`, {
         method: "OPTIONS",
         headers: {
           "Origin": origin,
           "apikey": SUPABASE_ANON_KEY!,
         },
       });
       
       const acao = response.headers.get("Access-Control-Allow-Origin");
       const body = await response.text();
       
       if (response.status !== 403) {
         throw new Error(`${func}: Expected 403 for origin ${origin}, got ${response.status}`);
       }
       
       if (acao !== null) {
         throw new Error(`${func}: Expected no ACAO header for ${origin}, got ${acao}`);
       }
       
       if (!body.includes("CORS_NOT_ALLOWED")) {
         throw new Error(`${func}: Expected CORS_NOT_ALLOWED error for ${origin}`);
       }
     }
   }
 });
 
 Deno.test("CORS: No Origin header (server-to-server) works", async () => {
   for (const func of FUNCTIONS) {
     const response = await fetch(`${FUNCTIONS_URL}/${func}`, {
       method: "OPTIONS",
       headers: {
         "apikey": SUPABASE_ANON_KEY!,
         // No Origin header
       },
     });
     
     await response.text(); // Consume body
     
     // Should succeed (200 OK) - server-to-server has no CORS restrictions
     if (response.status !== 200) {
       throw new Error(`${func}: Expected 200 for no-origin request, got ${response.status}`);
     }
     
     // Should NOT have ACAO header when no Origin sent
     const acao = response.headers.get("Access-Control-Allow-Origin");
     if (acao !== null) {
       throw new Error(`${func}: Expected no ACAO when no Origin sent, got ${acao}`);
     }
   }
 });
 
 Deno.test("CORS: POST with disallowed origin returns 403", async () => {
   const func = "generate-caption";
   const origin = "https://evil.com";
   
   const response = await fetch(`${FUNCTIONS_URL}/${func}`, {
     method: "POST",
     headers: {
       "Origin": origin,
       "Content-Type": "application/json",
       "apikey": SUPABASE_ANON_KEY!,
       "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
     },
     body: JSON.stringify({ prompt: "test" }),
   });
   
   const body = await response.text();
   
   if (response.status !== 403) {
     throw new Error(`Expected 403, got ${response.status}: ${body}`);
   }
   
   const acao = response.headers.get("Access-Control-Allow-Origin");
   if (acao !== null) {
     throw new Error(`Expected no ACAO header, got ${acao}`);
   }
 });