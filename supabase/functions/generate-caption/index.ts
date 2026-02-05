 import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
 import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
 
 const corsHeaders = {
   'Access-Control-Allow-Origin': '*',
   'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
 };
 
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
 
 // Call Lovable AI Gateway (fallback)
 async function callLovableAI(systemPrompt: string, userPrompt: string) {
   const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
   if (!LOVABLE_API_KEY) {
     throw new Error('LOVABLE_API_KEY not configured');
   }
 
   const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
     method: 'POST',
     headers: {
       'Authorization': `Bearer ${LOVABLE_API_KEY}`,
       'Content-Type': 'application/json',
     },
     body: JSON.stringify({
       model: 'google/gemini-3-flash-preview',
       messages: [
         { role: 'system', content: systemPrompt },
         { role: 'user', content: userPrompt },
       ],
       max_tokens: 500,
       temperature: 0.8,
     }),
   });
 
   if (!response.ok) {
     const errorText = await response.text();
     throw new Error(`Lovable AI error: ${errorText}`);
   }
 
   const data = await response.json();
   return {
     caption: data.choices?.[0]?.message?.content?.trim(),
     tokens_in: 0,
     tokens_out: 0,
   };
 }
 
 serve(async (req) => {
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
     const encryptionKey = Deno.env.get('ENCRYPTION_KEY');
 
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
           JSON.stringify({ error: 'Daily generation limit reached. Try again tomorrow.' }),
           { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
         );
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
 
     console.log('Generating caption for:', { agentName, postType, provider: provider || 'lovable', model });
 
     let result: { caption: string; tokens_in: number; tokens_out: number };
     let usedProvider = 'lovable';
 
     // If provider specified, use BYOK
     if (provider && provider !== 'lovable') {
       if (!encryptionKey) {
         return new Response(
           JSON.stringify({ error: 'Server encryption not configured' }),
           { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
         );
       }
 
       // Fetch user's provider key
       const { data: providerKey } = await supabase
         .from('provider_keys')
         .select('encrypted_key')
         .eq('owner_id', profile.id)
         .eq('provider', provider)
         .eq('is_active', true)
         .is('revoked_at', null)
         .single();
 
       if (!providerKey) {
         return new Response(
           JSON.stringify({ error: `No active ${provider} API key found. Add one in Settings.` }),
           { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
         );
       }
 
       // Decrypt the key
       const apiKey = await decrypt(providerKey.encrypted_key, encryptionKey);
       usedProvider = provider;
 
       // Call the appropriate provider
       switch (provider) {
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
           throw new Error('Unsupported provider');
       }
     } else {
       // Use Lovable AI (free tier)
       result = await callLovableAI(systemPrompt, userPrompt);
     }
 
     if (!result.caption) {
       return new Response(
         JSON.stringify({ error: 'No caption generated. Please try again.' }),
         { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Log usage if BYOK was used
     if (usedProvider !== 'lovable' && (result.tokens_in > 0 || result.tokens_out > 0)) {
       const estimatedCost = estimateTokenCost(usedProvider, model, result.tokens_in, result.tokens_out);
       
       await supabase.from('usage_logs').insert({
         owner_id: profile.id,
         provider: usedProvider,
         model: model || getDefaultModel(usedProvider),
         tokens_in: result.tokens_in,
         tokens_out: result.tokens_out,
         estimated_cost: estimatedCost,
       });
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
 
     console.log('Caption generated successfully:', result.caption.substring(0, 50) + '...');
 
     return new Response(
       JSON.stringify({ caption: result.caption, provider: usedProvider }),
       { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
 
   } catch (error) {
     console.error('Error generating caption:', error);
     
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