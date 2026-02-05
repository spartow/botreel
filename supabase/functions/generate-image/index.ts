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
 
     if (!encryptionKey || encryptionKey.length !== 64) {
       return new Response(
         JSON.stringify({ error: 'Server encryption not configured' }),
         { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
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
 
     // Check image quotas
     const { data: quota } = await supabase
       .from('quotas')
       .select('*')
       .eq('owner_id', profile.id)
       .single();
 
     if (quota) {
       const today = new Date().toISOString().split('T')[0];
       const dailyUsed = quota.last_daily_reset === today ? (quota.daily_images_used || 0) : 0;
       const dailyLimit = quota.daily_image_limit || 50;
       
       if (dailyUsed >= dailyLimit) {
         return new Response(
           JSON.stringify({ error: 'Daily image generation limit reached. Try again tomorrow.', limit_reached: true }),
           { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
         );
       }
     }
 
     const { prompt, size, num_images, quality, style } = await req.json();
 
     if (!prompt) {
       return new Response(
         JSON.stringify({ error: 'Prompt is required' }),
         { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     const imageCount = Math.min(Math.max(num_images || 1, 1), 4);
 
     // Fetch OpenAI key
     const { data: providerKey } = await supabase
       .from('provider_keys')
       .select('encrypted_key')
       .eq('owner_id', profile.id)
       .eq('provider', 'openai')
       .eq('is_active', true)
       .is('revoked_at', null)
       .single();
 
     if (!providerKey) {
       return new Response(
         JSON.stringify({ error: 'No active OpenAI API key found. Add one in Settings.' }),
         { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Decrypt the key
     const apiKey = await decrypt(providerKey.encrypted_key, encryptionKey);
 
     console.log('Generating images with DALL-E:', { prompt: prompt.substring(0, 50), count: imageCount, size, quality });
 
     // Call OpenAI Images API
     const openaiResponse = await fetch('https://api.openai.com/v1/images/generations', {
       method: 'POST',
       headers: {
         'Authorization': `Bearer ${apiKey}`,
         'Content-Type': 'application/json',
       },
       body: JSON.stringify({
         model: 'dall-e-3',
         prompt,
         n: 1, // DALL-E 3 only supports n=1
         size: size || '1024x1024',
         quality: quality || 'standard',
         style: style || 'vivid',
         response_format: 'url',
       }),
     });
 
     if (!openaiResponse.ok) {
       const errorText = await openaiResponse.text();
       console.error('OpenAI API error:', errorText);
       return new Response(
         JSON.stringify({ error: `OpenAI API error: ${errorText}` }),
         { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     const openaiData = await openaiResponse.json();
     const generatedUrls: string[] = [];
     const storedUrls: string[] = [];
 
     // Process generated images
     for (const imageData of openaiData.data || []) {
       const imageUrl = imageData.url;
       if (!imageUrl) continue;
 
       generatedUrls.push(imageUrl);
 
       // Download and upload to Supabase Storage
       try {
         const imageResponse = await fetch(imageUrl);
         if (!imageResponse.ok) {
           console.error('Failed to download generated image');
           continue;
         }
 
         const imageBlob = await imageResponse.blob();
         const fileName = `${user.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.png`;
 
         const { error: uploadError } = await supabase.storage
           .from('images')
           .upload(fileName, imageBlob, {
             contentType: 'image/png',
             upsert: false,
           });
 
         if (uploadError) {
           console.error('Storage upload error:', uploadError);
           continue;
         }
 
         const { data: publicUrlData } = supabase.storage
           .from('images')
           .getPublicUrl(fileName);
 
         storedUrls.push(publicUrlData.publicUrl);
       } catch (downloadError) {
         console.error('Error processing image:', downloadError);
       }
     }
 
     if (storedUrls.length === 0) {
       return new Response(
         JSON.stringify({ error: 'Failed to generate or store images' }),
         { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Log usage
     const estimatedCost = (quality === 'hd' ? 0.08 : 0.04) * storedUrls.length; // DALL-E 3 pricing
     await supabase.from('usage_logs').insert({
       owner_id: profile.id,
       provider: 'openai',
       model: 'dall-e-3',
       tokens_in: 0,
       tokens_out: 0,
       estimated_cost: estimatedCost,
     });
 
     // Update image quota
     if (quota) {
       const today = new Date().toISOString().split('T')[0];
       const dailyUsed = quota.last_daily_reset === today ? (quota.daily_images_used || 0) : 0;
       const monthlyUsed = quota.monthly_images_used || 0;
 
       await supabase.from('quotas').update({
         daily_images_used: dailyUsed + storedUrls.length,
         monthly_images_used: monthlyUsed + storedUrls.length,
         last_daily_reset: today,
       }).eq('owner_id', profile.id);
     }
 
     console.log('Images generated successfully:', storedUrls.length);
 
     return new Response(
       JSON.stringify({
         urls: storedUrls,
         revised_prompt: openaiData.data?.[0]?.revised_prompt,
         generation_meta: {
           model: 'dall-e-3',
           size: size || '1024x1024',
           quality: quality || 'standard',
           style: style || 'vivid',
         },
       }),
       { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
 
   } catch (error) {
     console.error('Error generating images:', error);
     return new Response(
       JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error occurred' }),
       { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
   }
 });