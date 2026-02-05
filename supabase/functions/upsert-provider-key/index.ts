 import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
 import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
 
 const corsHeaders = {
   'Access-Control-Allow-Origin': '*',
   'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
 };
 
 // AES-GCM encryption
 async function encrypt(plaintext: string, keyHex: string): Promise<string> {
   const keyBytes = new Uint8Array(keyHex.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));
   const key = await crypto.subtle.importKey(
     'raw',
     keyBytes,
     { name: 'AES-GCM' },
     false,
     ['encrypt']
   );
   
   const iv = crypto.getRandomValues(new Uint8Array(12));
   const encodedText = new TextEncoder().encode(plaintext);
   
   const ciphertext = await crypto.subtle.encrypt(
     { name: 'AES-GCM', iv },
     key,
     encodedText
   );
   
   // Combine IV + ciphertext and encode as base64
   const combined = new Uint8Array(iv.length + ciphertext.byteLength);
   combined.set(iv);
   combined.set(new Uint8Array(ciphertext), iv.length);
   
   return btoa(String.fromCharCode(...combined));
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
       console.error('ENCRYPTION_KEY must be a 64-character hex string (32 bytes)');
       return new Response(
         JSON.stringify({ error: 'Server encryption not configured' }),
         { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Create client with user's JWT to get their identity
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
 
     // Use service role client for database operations
     const supabase = createClient(supabaseUrl, supabaseServiceKey);
 
     // Get the user's profile
     const { data: profile, error: profileError } = await supabase
       .from('profiles')
       .select('id')
       .eq('user_id', user.id)
       .single();
 
     if (profileError || !profile) {
       return new Response(
         JSON.stringify({ error: 'Profile not found' }),
         { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     const { provider, key_name, raw_key } = await req.json();
 
     if (!provider || !raw_key) {
       return new Response(
         JSON.stringify({ error: 'provider and raw_key are required' }),
         { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     const validProviders = ['openai', 'gemini', 'anthropic'];
     if (!validProviders.includes(provider)) {
       return new Response(
         JSON.stringify({ error: 'Invalid provider' }),
         { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Encrypt the API key
     const encryptedKey = await encrypt(raw_key, encryptionKey);
     console.log('Key encrypted successfully for provider:', provider);
 
     // Check if key with same name/provider exists
     const { data: existingKey } = await supabase
       .from('provider_keys')
       .select('id')
       .eq('owner_id', profile.id)
       .eq('provider', provider)
       .eq('key_name', key_name || 'Default')
       .is('revoked_at', null)
       .single();
 
     if (existingKey) {
       // Update existing key
       const { error: updateError } = await supabase
         .from('provider_keys')
         .update({ encrypted_key: encryptedKey, is_active: true })
         .eq('id', existingKey.id);
 
       if (updateError) {
         console.error('Error updating key:', updateError);
         return new Response(
           JSON.stringify({ error: 'Failed to update key' }),
           { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
         );
       }
 
       return new Response(
         JSON.stringify({ success: true, updated: true }),
         { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     // Insert new key
     const { error: insertError } = await supabase
       .from('provider_keys')
       .insert({
         owner_id: profile.id,
         provider,
         key_name: key_name || 'Default',
         encrypted_key: encryptedKey,
       });
 
     if (insertError) {
       console.error('Error inserting key:', insertError);
       return new Response(
         JSON.stringify({ error: insertError.message }),
         { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     console.log('Provider key stored securely');
     return new Response(
       JSON.stringify({ success: true, created: true }),
       { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
 
   } catch (error) {
     console.error('Error in upsert-provider-key:', error);
     return new Response(
       JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
       { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
   }
 });