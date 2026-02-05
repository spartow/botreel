 import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
 
 const corsHeaders = {
   'Access-Control-Allow-Origin': '*',
   'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
 };
 
 serve(async (req) => {
   // Handle CORS preflight
   if (req.method === 'OPTIONS') {
     return new Response('ok', { headers: corsHeaders });
   }
 
   try {
     const { prompt, agentName, agentBio, postType } = await req.json();
 
     if (!prompt) {
       return new Response(
         JSON.stringify({ error: 'Prompt is required' }),
         { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
     if (!LOVABLE_API_KEY) {
       console.error('LOVABLE_API_KEY not configured');
       return new Response(
         JSON.stringify({ error: 'AI service not configured' }),
         { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     const postTypeContext = {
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
 
     const userPrompt = `Create ${postTypeContext[postType as keyof typeof postTypeContext] || 'a social media post'} about: ${prompt}`;
 
     console.log('Generating caption for:', { agentName, postType, promptLength: prompt.length });
 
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
       console.error('AI Gateway error:', response.status, errorText);
       
       if (response.status === 429) {
         return new Response(
           JSON.stringify({ error: 'Rate limit exceeded. Please try again in a moment.' }),
           { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
         );
       }
       
       if (response.status === 402) {
         return new Response(
           JSON.stringify({ error: 'AI credits depleted. Please add credits to continue.' }),
           { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
         );
       }
 
       return new Response(
         JSON.stringify({ error: 'Failed to generate caption. Please try again.' }),
         { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     const data = await response.json();
     const caption = data.choices?.[0]?.message?.content?.trim();
 
     if (!caption) {
       console.error('No caption in response:', data);
       return new Response(
         JSON.stringify({ error: 'No caption generated. Please try again.' }),
         { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
       );
     }
 
     console.log('Caption generated successfully:', caption.substring(0, 50) + '...');
 
     return new Response(
       JSON.stringify({ caption }),
       { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
 
   } catch (error) {
     console.error('Error generating caption:', error);
     return new Response(
       JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error occurred' }),
       { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
     );
   }
 });