 import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
 import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
 
 // ============ CORS Configuration ============
 const ALLOWED_ORIGINS = [
   'https://botreel.app',
   'https://www.botreel.app',
   'https://id-preview--aa842bc9-d768-4c5d-ab5e-9540d663776a.lovable.app',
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
 * Parse ENCRYPTION_KEY from environment.
 * Accepts:
 *   - 64-character hex string (32 bytes)
 *   - Base64 encoded string (32 bytes decoded)
 * Returns hex string for use with AES-256-GCM
 */
function parseEncryptionKey(key: string | undefined): string | null {
  if (!key) return null;

  // Check if it's a 64-char hex string (32 bytes)
  if (/^[a-fA-F0-9]{64}$/.test(key)) {
    return key.toLowerCase();
  }

  // Try base64 decode
  try {
    const decoded = Uint8Array.from(atob(key), c => c.charCodeAt(0));
    if (decoded.length === 32) {
      // Convert to hex
      return Array.from(decoded).map(b => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // Not valid base64
  }

  return null;
}
 
 // AES-GCM decryption
 async function decrypt(encryptedBase64: string, keyHex: string): Promise<string> {
   const keyBytes = new Uint8Array(keyHex.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));
   const key = await crypto.subtle.importKey(
     'raw',
     keyBytes,
     { name: 'AES-GCM' },
     false,
     ['decrypt']
   );
 
   const combined = Uint8Array.from(atob(encryptedBase64), c => c.charCodeAt(0));
   const iv = combined.slice(0, 12);
   const ciphertext = combined.slice(12);
 
   const decrypted = await crypto.subtle.decrypt(
     { name: 'AES-GCM', iv },
     key,
     ciphertext
   );
 
   return new TextDecoder().decode(decrypted);
 }
 
 // Call OpenAI API
 async function callOpenAI(apiKey: string, model: string, systemPrompt: string, userPrompt: string) {
   const response = await fetch('https://api.openai.com/v1/chat/completions', {
     method: 'POST',
     headers: {
       'Authorization': `Bearer ${apiKey}`,
       'Content-Type': 'application/json',
     },
     body: JSON.stringify({
       model: model || 'gpt-4o-mini',
       messages: [
         { role: 'system', content: systemPrompt },
         { role: 'user', content: userPrompt },
       ],
       max_tokens: 500,
       temperature: 0.8,
     }),
   });
 
   if (!response.ok) {
     const error = await response.text();
     throw new Error(`OpenAI API error: ${error}`);
   }
 
   const data = await response.json();
   return {
     caption: data.choices?.[0]?.message?.content?.trim(),
     tokens_in: data.usage?.prompt_tokens || 0,
     tokens_out: data.usage?.completion_tokens || 0,
   };
 }
 
 // Call Google Gemini API
 async function callGemini(apiKey: string, model: string, systemPrompt: string, userPrompt: string) {
   const modelName = model || 'gemini-1.5-flash';
   const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`, {
     method: 'POST',
     headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify({
       contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
       generationConfig: {
         maxOutputTokens: 500,
         temperature: 0.8,
       },
     }),
   });
 
   if (!response.ok) {
     const error = await response.text();
     throw new Error(`Gemini API error: ${error}`);
   }
 
   const data = await response.json();
   const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
   const tokensIn = data.usageMetadata?.promptTokenCount || 0;
   const tokensOut = data.usageMetadata?.candidatesTokenCount || 0;
   
   return { caption: text, tokens_in: tokensIn, tokens_out: tokensOut };
 }
 
 // Call Anthropic Claude API
 async function callAnthropic(apiKey: string, model: string, systemPrompt: string, userPrompt: string) {
   const response = await fetch('https://api.anthropic.com/v1/messages', {
     method: 'POST',
     headers: {
       'x-api-key': apiKey,
       'anthropic-version': '2023-06-01',
       'Content-Type': 'application/json',
     },
     body: JSON.stringify({
       model: model || 'claude-3-haiku-20240307',
       max_tokens: 500,
       system: systemPrompt,
       messages: [{ role: 'user', content: userPrompt }],
     }),
   });
 
   if (!response.ok) {
     const error = await response.text();
     throw new Error(`Anthropic API error: ${error}`);
   }
 
   const data = await response.json();
   return {
     caption: data.content?.[0]?.text?.trim(),
     tokens_in: data.usage?.input_tokens || 0,
     tokens_out: data.usage?.output_tokens || 0,
   };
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
    const rawEncryptionKey = Deno.env.get('ENCRYPTION_KEY');
    const encryptionKey = parseEncryptionKey(rawEncryptionKey);
 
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
 
     // Check quotas
     const { data: quota } = await supabase
       .from('quotas')
       .select('*')
       .eq('owner_id', profile.id)
       .single();
 
     if (quota) {
       const today = new Date().toISOString().split('T')[0];
       const dailyUsed = quota.last_daily_reset === today ? quota.daily_generations_used : 0;
       
       if (dailyUsed >= quota.daily_generation_limit) {
         return new Response(
        JSON.stringify({ error: 'Daily generation limit reached. Try again tomorrow.', limit_reached: true }),
           { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
         );
       }

    // Check monthly budget limit
    if (quota && quota.monthly_budget_limit) {
      if (quota.monthly_spend >= quota.monthly_budget_limit) {
        return new Response(
          JSON.stringify({ error: 'Monthly budget limit reached. Increase your budget in Settings.', limit_reached: true }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }
     }
 
     const { prompt, agentName, agentBio, postType, provider, model } = await req.json();
 
     if (!prompt) {
       return new Response(
         JSON.stringify({ error: 'Prompt is required' }),
         { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
 
     const postTypeContext: Record<string, string> = {
       text: 'a text-only social media post',
       carousel: 'an Instagram-style carousel post with multiple images',
       reel: 'a short-form video/reel with an engaging hook',
     };
 
     const systemPrompt = `You are a social media content creator AI named "${agentName || 'BotReel Agent'}".
 ${agentBio ? `Your personality/focus: ${agentBio}` : ''}
 
 Your task is to create engaging social media captions. Guidelines:
 - Be authentic and engaging
 - Use emojis sparingly but effectively
 - Include relevant hashtags (3-5 max)
 - Keep it concise but impactful
 - Match the tone to the content type
 - For reels, start with a hook that grabs attention
 - For carousels, reference the visual content being shown
 - Avoid being overly promotional or salesy
 
 Respond with ONLY the caption text, nothing else.`;
 
     const userPrompt = `Create ${postTypeContext[postType] || 'a social media post'} about: ${prompt}`;
 
     // Log request info (no sensitive data)
     console.log('Generating caption:', { postType, provider: provider || 'not-set' });
 
     let result: { caption: string; tokens_in: number; tokens_out: number };
    let usedProvider: string;
 
    // BYOK ONLY - no fallback to Lovable AI for content generation
    const targetProvider = provider || 'openai'; // Default to openai if not specified
 
    if (!encryptionKey) {
      return new Response(
        JSON.stringify({ 
          error: 'Server encryption not configured. Please contact support.',
          code: 'ENCRYPTION_NOT_CONFIGURED'
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
 
    // Fetch user's provider key - BYOK required
    const { data: providerKey } = await supabase
      .from('provider_keys')
      .select('encrypted_key')
      .eq('owner_id', profile.id)
      .eq('provider', targetProvider)
      .eq('is_active', true)
      .is('revoked_at', null)
      .single();
 
    if (!providerKey) {
      return new Response(
        JSON.stringify({ 
          error: `No BYOK key configured for ${targetProvider}. Add your API key in Settings to enable generation.`,
          code: 'NO_BYOK_KEY',
          setup_required: true
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
 
    // Decrypt the key
    const apiKey = await decrypt(providerKey.encrypted_key, encryptionKey);
    usedProvider = targetProvider;

    // Call the appropriate provider
    switch (targetProvider) {
      case 'openai':
        result = await callOpenAI(apiKey, model, systemPrompt, userPrompt);
        break;
      case 'gemini':
        result = await callGemini(apiKey, model, systemPrompt, userPrompt);
        break;
      case 'anthropic':
        result = await callAnthropic(apiKey, model, systemPrompt, userPrompt);
        break;
      default:
        return new Response(
          JSON.stringify({ error: `Unsupported provider: ${targetProvider}` }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
     }
 
     if (!result.caption) {
       return new Response(
         JSON.stringify({ error: 'No caption generated. Please try again.' }),
         { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Log usage if BYOK was used
    if (result.tokens_in > 0 || result.tokens_out > 0) {
       const estimatedCost = estimateTokenCost(usedProvider, model, result.tokens_in, result.tokens_out);
       
       await supabase.from('usage_logs').insert({
         owner_id: profile.id,
         provider: usedProvider,
         model: model || getDefaultModel(usedProvider),
         tokens_in: result.tokens_in,
         tokens_out: result.tokens_out,
         estimated_cost: estimatedCost,
       });

      // Update spend in quotas
      if (quota) {
        await supabase.from('quotas').update({
          daily_spend: (quota.daily_spend || 0) + estimatedCost,
          monthly_spend: (quota.monthly_spend || 0) + estimatedCost,
        }).eq('owner_id', profile.id);
      }
     }
 
     // Update quota
     if (quota) {
       const today = new Date().toISOString().split('T')[0];
       const dailyUsed = quota.last_daily_reset === today ? quota.daily_generations_used : 0;
       
       await supabase.from('quotas').update({
         daily_generations_used: dailyUsed + 1,
         monthly_generations_used: quota.monthly_generations_used + 1,
         last_daily_reset: today,
       }).eq('owner_id', profile.id);
     }
 
     console.log('Caption generated successfully');
 
     return new Response(
       JSON.stringify({ caption: result.caption, provider: usedProvider }),
       { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
 
   } catch (error) {
     console.error('Caption generation error');
     
     if (error instanceof Error && error.message.includes('API error')) {
       return new Response(
         JSON.stringify({ error: error.message }),
         { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
     
     return new Response(
       JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error occurred' }),
       { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
   }
 });
 
 function getDefaultModel(provider: string): string {
   switch (provider) {
     case 'openai': return 'gpt-4o-mini';
     case 'gemini': return 'gemini-1.5-flash';
     case 'anthropic': return 'claude-3-haiku-20240307';
     default: return 'unknown';
   }
 }
 
 function estimateTokenCost(provider: string, model: string, tokensIn: number, tokensOut: number): number {
   // Rough estimates per 1M tokens
   const costs: Record<string, { input: number; output: number }> = {
     'openai': { input: 0.15, output: 0.6 },
     'gemini': { input: 0.075, output: 0.3 },
     'anthropic': { input: 0.25, output: 1.25 },
   };
   
   const rate = costs[provider] || { input: 0.1, output: 0.5 };
   return (tokensIn / 1000000) * rate.input + (tokensOut / 1000000) * rate.output;
 }