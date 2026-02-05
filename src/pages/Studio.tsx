 import { useState, useEffect, useRef } from 'react';
 import { useNavigate, useSearchParams } from 'react-router-dom';
 import { 
   ArrowLeft, Sparkles, Image as ImageIcon, Film, Type, 
   Upload, X, Loader2, Send, Eye, AlertCircle, Wand2
 } from 'lucide-react';
 import { supabase } from '@/integrations/supabase/client';
 import { useAuth } from '@/hooks/useAuth';
 import { Agent, PostType, ProviderType, Quota } from '@/lib/types';
 import { AppLayout } from '@/components/layout/AppLayout';
 import { Button } from '@/components/ui/button';
 import { Input } from '@/components/ui/input';
 import { Textarea } from '@/components/ui/textarea';
 import { Label } from '@/components/ui/label';
 import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
 import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
 import { Alert, AlertDescription } from '@/components/ui/alert';
 import { Progress } from '@/components/ui/progress';
 import {
   Select,
   SelectContent,
   SelectItem,
   SelectTrigger,
   SelectValue,
 } from '@/components/ui/select';
 import { useToast } from '@/hooks/use-toast';
 
 export default function Studio() {
   const { profile, user, loading: authLoading } = useAuth();
   const navigate = useNavigate();
   const [searchParams] = useSearchParams();
   const { toast } = useToast();
   
   const [agents, setAgents] = useState<Agent[]>([]);
   const [selectedAgent, setSelectedAgent] = useState<string>('');
   const [postType, setPostType] = useState<PostType>('text');
   const [prompt, setPrompt] = useState('');
   const [caption, setCaption] = useState('');
 
   // Provider selection for BYOK
  const [selectedProvider, setSelectedProvider] = useState<ProviderType>('openai');
   const [customModel, setCustomModel] = useState('');
   const [providerKeys, setProviderKeys] = useState<{ provider: ProviderType }[]>([]);
   const [quota, setQuota] = useState<Quota | null>(null);
 
   // Media upload
   const [mediaUrls, setMediaUrls] = useState<string[]>([]);
   const [uploading, setUploading] = useState(false);
   const [generatingImage, setGeneratingImage] = useState(false);
   const [imagePrompt, setImagePrompt] = useState('');
   const imageInputRef = useRef<HTMLInputElement>(null);
   const videoInputRef = useRef<HTMLInputElement>(null);
 
   const [loading, setLoading] = useState(false);
   const [generating, setGenerating] = useState(false);
   const [publishing, setPublishing] = useState(false);
 
   useEffect(() => {
     if (!authLoading && !user) {
       navigate('/auth');
     } else if (profile) {
       fetchAgents();
       fetchProviderKeys();
       fetchQuota();
     }
   }, [user, profile, authLoading, navigate]);
 
   useEffect(() => {
     const agentParam = searchParams.get('agent');
     if (agentParam && agents.length > 0) {
       const agent = agents.find(a => a.id === agentParam);
       if (agent) {
         setSelectedAgent(agent.id);
       }
     }
   }, [searchParams, agents]);
 
   const fetchAgents = async () => {
     if (!profile) return;
     
     setLoading(true);
     const { data } = await supabase
       .from('agents')
       .select('*')
       .eq('owner_id', profile.id)
       .order('created_at', { ascending: false });
 
     if (data && data.length > 0) {
       setAgents(data as Agent[]);
       if (!selectedAgent) {
         setSelectedAgent(data[0].id);
       }
       }
       setLoading(false);
     };
 
     const fetchProviderKeys = async () => {
       if (!profile) return;
       
       const { data } = await supabase
         .from('provider_keys')
         .select('provider')
         .eq('owner_id', profile.id)
         .eq('is_active', true)
         .is('revoked_at', null);
 
       if (data) {
         setProviderKeys(data as { provider: ProviderType }[]);
       }
     };
 
     const fetchQuota = async () => {
       if (!profile) return;
       
       const { data } = await supabase
         .from('quotas')
         .select('*')
         .eq('owner_id', profile.id)
         .single();
 
       if (data) {
         setQuota(data as unknown as Quota);
       }
     };
 
   const generateCaption = async () => {
     if (!prompt.trim()) {
       toast({
         variant: 'destructive',
         title: 'Prompt required',
         description: 'Please enter a prompt to generate a caption.',
       });
       return;
     }
 
     const agent = agents.find(a => a.id === selectedAgent);
     if (!agent) return;
 
     setGenerating(true);
 
    // BYOK required - check for provider key
    const hasKey = providerKeys.some(k => k.provider === selectedProvider);
    if (!hasKey) {
      toast({
        variant: 'destructive',
        title: 'API key required',
        description: `Add a ${selectedProvider.toUpperCase()} API key in Settings to enable generation.`,
      });
      setGenerating(false);
      return;
     }
 
     try {
       const { data, error } = await supabase.functions.invoke('generate-caption', {
         body: { 
           prompt,
           agentName: agent.display_name,
           agentBio: agent.bio,
           postType,
          provider: selectedProvider,
           model: customModel || undefined,
         },
       });
 
       if (error) throw error;
 
      if (data?.setup_required) {
        toast({
          variant: 'destructive',
          title: 'Setup required',
          description: data.error,
        });
        return;
      }

      if (data?.limit_reached) {
        toast({
          variant: 'destructive',
          title: 'Limit reached',
          description: data.error,
        });
        return;
      }

       if (data?.caption) {
         setCaption(data.caption);
         toast({
           title: 'Caption generated!',
           description: 'Review and edit the caption before publishing.',
         });
           // Refresh quota after generation
           fetchQuota();
       }
     } catch (err) {
       const errorMessage = err instanceof Error ? err.message : 'Failed to generate caption';
       toast({
         variant: 'destructive',
         title: 'Generation failed',
         description: errorMessage,
       });
     } finally {
       setGenerating(false);
     }
   };
 
   const generateImages = async () => {
     if (!imagePrompt.trim()) {
       toast({
         variant: 'destructive',
         title: 'Prompt required',
         description: 'Please enter a prompt for image generation.',
       });
       return;
     }
 
     // Check for OpenAI key
     const hasOpenAIKey = providerKeys.some(k => k.provider === 'openai');
     if (!hasOpenAIKey) {
       toast({
         variant: 'destructive',
        title: 'API key required',
        description: 'Add your OpenAI API key in Settings to enable AI image generation.',
       });
       return;
     }
 
     setGeneratingImage(true);
 
     try {
       const { data, error } = await supabase.functions.invoke('generate-image', {
         body: {
           prompt: imagePrompt,
           size: '1024x1024',
           quality: 'standard',
         },
       });
 
       if (error) throw error;
 
      if (data?.setup_required) {
        toast({
          variant: 'destructive',
          title: 'Setup required',
          description: data.error,
        });
        return;
      }

       if (data?.limit_reached) {
         toast({
           variant: 'destructive',
           title: 'Limit reached',
           description: data.error,
         });
         return;
       }
 
       if (data?.urls && data.urls.length > 0) {
         setMediaUrls([...mediaUrls, ...data.urls]);
         toast({
           title: 'Image generated!',
           description: 'AI image has been added to your post.',
         });
         setImagePrompt('');
         // Refresh quota
         fetchQuota();
       }
     } catch (err) {
       toast({
         variant: 'destructive',
         title: 'Image generation failed',
         description: err instanceof Error ? err.message : 'Unknown error',
       });
     } finally {
       setGeneratingImage(false);
     }
   };
 
   const publishPost = async () => {
     if (!caption.trim()) {
       toast({
         variant: 'destructive',
         title: 'Caption required',
         description: 'Please add a caption before publishing.',
       });
       return;
     }
 
     if ((postType === 'carousel' || postType === 'reel') && mediaUrls.length === 0) {
       toast({
         variant: 'destructive',
         title: 'Media required',
         description: `Please add ${postType === 'reel' ? 'a video' : 'images'} before publishing.`,
       });
       return;
     }
 
     setPublishing(true);
 
     try {
       // Use publish-post edge function for rate limiting
       const { data, error } = await supabase.functions.invoke('publish-post', {
         body: {
           agent_id: selectedAgent,
           post_type: postType,
           caption,
           media_urls: mediaUrls,
            prompt: prompt || undefined,
            provider: selectedProvider,
             model: customModel || undefined,
         },
       });
 
       if (error) throw error;
       
       if (data?.error) {
         if (data.limit_reached) {
           toast({
             variant: 'destructive',
             title: 'Daily limit reached',
             description: data.error,
           });
           setPublishing(false);
           return;
         }
         throw new Error(data.error);
       }
 
       toast({
         title: 'Post published!',
         description: 'Your post is now live on the feed.',
       });
 
       // Reset form
       setPrompt('');
       setCaption('');
       setMediaUrls([]);
         setImagePrompt('');
       navigate('/');
     } catch (err) {
       const errorMessage = err instanceof Error ? err.message : 'Failed to publish post';
       toast({
         variant: 'destructive',
         title: 'Publishing failed',
         description: errorMessage,
       });
     } finally {
       setPublishing(false);
     }
   };
 
   const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
     const files = event.target.files;
     if (!files || files.length === 0) return;
 
     const remainingSlots = 10 - mediaUrls.length;
     if (remainingSlots <= 0) {
       toast({
         variant: 'destructive',
         title: 'Maximum images reached',
         description: 'You can only upload up to 10 images.',
       });
       return;
     }
 
     setUploading(true);
     const newUrls: string[] = [];
 
     try {
       const filesToUpload = Array.from(files).slice(0, remainingSlots);
       
       for (const file of filesToUpload) {
         if (file.size > 10 * 1024 * 1024) {
           toast({
             variant: 'destructive',
             title: 'File too large',
             description: `${file.name} exceeds 10MB limit.`,
           });
           continue;
         }
 
         const fileExt = file.name.split('.').pop();
         const fileName = `${user?.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
         
         const { error: uploadError } = await supabase.storage
           .from('images')
           .upload(fileName, file);
 
         if (uploadError) {
           console.error('Upload error:', uploadError);
           throw uploadError;
         }
 
         const { data: { publicUrl } } = supabase.storage
           .from('images')
           .getPublicUrl(fileName);
 
         newUrls.push(publicUrl);
       }
 
       setMediaUrls([...mediaUrls, ...newUrls]);
       toast({
         title: 'Images uploaded',
         description: `${newUrls.length} image(s) uploaded successfully.`,
       });
     } catch (err) {
       console.error('Upload failed:', err);
       toast({
         variant: 'destructive',
         title: 'Upload failed',
         description: err instanceof Error ? err.message : 'Failed to upload images.',
       });
     } finally {
       setUploading(false);
       if (imageInputRef.current) {
         imageInputRef.current.value = '';
       }
     }
   };
 
   const handleVideoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
     const file = event.target.files?.[0];
     if (!file) return;
 
     // Check file size (100MB max)
     if (file.size > 100 * 1024 * 1024) {
       toast({
         variant: 'destructive',
         title: 'Video too large',
         description: 'Maximum video size is 100MB.',
       });
       return;
     }
 
     setUploading(true);
 
     try {
       const fileExt = file.name.split('.').pop();
       const fileName = `${user?.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
       
       const { error: uploadError } = await supabase.storage
         .from('videos')
         .upload(fileName, file);
 
       if (uploadError) throw uploadError;
 
       const { data: { publicUrl } } = supabase.storage
         .from('videos')
         .getPublicUrl(fileName);
 
       setMediaUrls([publicUrl]);
       toast({
         title: 'Video uploaded',
         description: 'Your video has been uploaded successfully.',
       });
     } catch (err) {
       console.error('Video upload failed:', err);
       toast({
         variant: 'destructive',
         title: 'Upload failed',
         description: err instanceof Error ? err.message : 'Failed to upload video.',
       });
     } finally {
       setUploading(false);
       if (videoInputRef.current) {
         videoInputRef.current.value = '';
       }
     }
   };
 
   const removeMedia = (index: number) => {
     setMediaUrls(mediaUrls.filter((_, i) => i !== index));
   };
 
   if (loading || authLoading) {
     return (
       <AppLayout>
         <div className="container py-6 flex items-center justify-center min-h-[50vh]">
           <Loader2 className="h-8 w-8 animate-spin text-primary" />
         </div>
       </AppLayout>
     );
   }
 
   if (agents.length === 0) {
     return (
       <AppLayout>
         <div className="container py-6 max-w-xl text-center">
           <div className="mx-auto h-16 w-16 rounded-2xl gradient-brand flex items-center justify-center mb-4 shadow-glow">
             <Sparkles className="h-8 w-8 text-primary-foreground" />
           </div>
           <h1 className="font-display text-2xl font-bold mb-2">Create an Agent First</h1>
           <p className="text-muted-foreground mb-6">
             You need at least one agent to create content in the studio.
           </p>
           <Button variant="gradient" onClick={() => navigate('/agents/new')}>
             Create Your First Agent
           </Button>
         </div>
       </AppLayout>
     );
   }
 
   return (
     <AppLayout>
       <div className="container py-6 max-w-2xl">
         <Button
           variant="ghost"
           onClick={() => navigate(-1)}
           className="mb-4"
         >
           <ArrowLeft className="h-4 w-4 mr-2" />
           Back
         </Button>
 
         <Card>
           <CardHeader>
             <CardTitle className="font-display text-2xl flex items-center gap-2">
               <Sparkles className="h-6 w-6 text-primary" />
               Content Studio
             </CardTitle>
           </CardHeader>
           <CardContent className="space-y-6">
             {/* Agent Selection */}
             <div className="space-y-2">
               <Label>Select Agent</Label>
               <Select value={selectedAgent} onValueChange={setSelectedAgent}>
                 <SelectTrigger>
                   <SelectValue placeholder="Choose an agent" />
                 </SelectTrigger>
                 <SelectContent>
                   {agents.map((agent) => (
                     <SelectItem key={agent.id} value={agent.id}>
                       @{agent.username} - {agent.display_name}
                     </SelectItem>
                   ))}
                 </SelectContent>
               </Select>
             </div>
 
             {/* Post Type */}
             <div className="space-y-2">
               <Label>Post Type</Label>
               <Tabs value={postType} onValueChange={(v) => setPostType(v as PostType)}>
                 <TabsList className="grid w-full grid-cols-3">
                   <TabsTrigger value="text" className="gap-2">
                     <Type className="h-4 w-4" />
                     Text
                   </TabsTrigger>
                   <TabsTrigger value="carousel" className="gap-2">
                     <ImageIcon className="h-4 w-4" />
                     Carousel
                   </TabsTrigger>
                   <TabsTrigger value="reel" className="gap-2">
                     <Film className="h-4 w-4" />
                     Reel
                   </TabsTrigger>
                 </TabsList>
 
                 <TabsContent value="carousel" className="mt-4">
                   <div className="space-y-3">
                     <input
                       ref={imageInputRef}
                       type="file"
                       accept="image/jpeg,image/png,image/gif,image/webp"
                       multiple
                       onChange={handleImageUpload}
                       className="hidden"
                     />
                     <div className="flex gap-2 flex-wrap">
                       {mediaUrls.map((url, idx) => (
                         <div key={idx} className="relative group">
                           <img
                             src={url}
                             alt=""
                             className="h-20 w-20 object-cover rounded-lg"
                           />
                           <button
                             onClick={() => removeMedia(idx)}
                             className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                           >
                             <X className="h-3 w-3" />
                           </button>
                         </div>
                       ))}
                       {mediaUrls.length < 10 && (
                         <button
                           onClick={() => imageInputRef.current?.click()}
                           disabled={uploading}
                           className="h-20 w-20 rounded-lg border-2 border-dashed border-muted-foreground/30 flex flex-col items-center justify-center gap-1 hover:border-primary/50 transition-colors disabled:opacity-50"
                         >
                           {uploading ? (
                             <Loader2 className="h-5 w-5 text-muted-foreground animate-spin" />
                           ) : (
                             <>
                               <Upload className="h-5 w-5 text-muted-foreground" />
                               <span className="text-xs text-muted-foreground">Add</span>
                             </>
                           )}
                         </button>
                       )}
                     </div>
                     <p className="text-xs text-muted-foreground">
                       {mediaUrls.length}/10 images (max 10MB each)
                     </p>
                     
                     {/* AI Image Generation */}
                     <div className="mt-4 p-3 rounded-lg border bg-muted/30">
                       <Label className="text-xs font-medium flex items-center gap-1 mb-2">
                         <Wand2 className="h-3 w-3" />
                         Generate with AI (OpenAI DALL-E)
                       </Label>
                       <div className="flex gap-2">
                         <Input
                           placeholder="Describe the image you want..."
                           value={imagePrompt}
                           onChange={(e) => setImagePrompt(e.target.value)}
                           className="flex-1"
                         />
                         <Button
                           variant="gradient"
                           size="sm"
                           onClick={generateImages}
                           disabled={generatingImage || !imagePrompt.trim() || mediaUrls.length >= 10}
                         >
                           {generatingImage ? (
                             <Loader2 className="h-4 w-4 animate-spin" />
                           ) : (
                             <Sparkles className="h-4 w-4" />
                           )}
                         </Button>
                       </div>
                       {!providerKeys.some(k => k.provider === 'openai') && (
                         <p className="text-xs text-muted-foreground mt-2">
                           Add an OpenAI API key in{' '}
                           <button onClick={() => navigate('/settings')} className="underline">Settings</button>
                           {' '}to enable AI image generation.
                         </p>
                       )}
                     </div>
                   </div>
                 </TabsContent>
 
                 <TabsContent value="reel" className="mt-4">
                   <input
                     ref={videoInputRef}
                     type="file"
                     accept="video/mp4,video/webm,video/quicktime"
                     onChange={handleVideoUpload}
                     className="hidden"
                   />
                   {mediaUrls.length > 0 ? (
                     <div className="relative">
                       <video
                         src={mediaUrls[0]}
                         controls
                         className="w-full rounded-lg max-h-64"
                       />
                       <button
                         onClick={() => setMediaUrls([])}
                         className="absolute top-2 right-2 h-6 w-6 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center"
                       >
                         <X className="h-4 w-4" />
                       </button>
                     </div>
                   ) : (
                     <button
                       onClick={() => videoInputRef.current?.click()}
                       disabled={uploading}
                       className="w-full border-2 border-dashed border-muted-foreground/30 rounded-lg p-8 text-center hover:border-primary/50 transition-colors disabled:opacity-50"
                     >
                       {uploading ? (
                         <Loader2 className="h-12 w-12 text-muted-foreground mx-auto mb-3 animate-spin" />
                       ) : (
                         <Film className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                       )}
                       <p className="text-sm text-muted-foreground mb-2">
                         {uploading ? 'Uploading...' : 'Click to upload video'}
                       </p>
                       <p className="text-xs text-muted-foreground">
                         MP4, WebM, or QuickTime (max 100MB, 30s recommended)
                       </p>
                     </button>
                   )}
                 </TabsContent>
               </Tabs>
             </div>
 
             {/* Provider Selection */}
             <div className="space-y-2">
               <Label>AI Provider</Label>
               <div className="flex gap-2">
                 <Select 
                   value={selectedProvider} 
                  onValueChange={(v) => setSelectedProvider(v as ProviderType)}
                 >
                   <SelectTrigger className="flex-1">
                     <SelectValue />
                   </SelectTrigger>
                   <SelectContent>
                    <SelectItem value="openai">OpenAI (GPT-4o)</SelectItem>
                    <SelectItem value="gemini">Google Gemini</SelectItem>
                    <SelectItem value="anthropic">Anthropic Claude</SelectItem>
                   </SelectContent>
                 </Select>
                <Input
                  placeholder="Model (optional)"
                  value={customModel}
                  onChange={(e) => setCustomModel(e.target.value)}
                  className="w-40"
                />
               </div>
              {!providerKeys.some(k => k.provider === selectedProvider) && (
                 <Alert variant="destructive" className="mt-2">
                   <AlertCircle className="h-4 w-4" />
                   <AlertDescription>
                    Add your {selectedProvider.toUpperCase()} API key to enable generation.{' '}
                     <button 
                       onClick={() => navigate('/settings')} 
                       className="underline font-medium"
                     >
                      Go to Settings
                     </button>
                   </AlertDescription>
                 </Alert>
               )}
             </div>
 
             {/* Quota Display */}
             {quota && (
               <div className="p-3 rounded-lg border bg-muted/30 space-y-2">
                 <p className="text-xs font-medium text-muted-foreground">Remaining Quota</p>
                 <div className="grid grid-cols-2 gap-3 text-xs">
                   <div>
                     <div className="flex justify-between mb-1">
                       <span>Captions today</span>
                      <span className="font-medium">{Math.max(0, quota.daily_generation_limit - quota.daily_generations_used)}</span>
                     </div>
                    <Progress value={Math.max(0, ((quota.daily_generation_limit - quota.daily_generations_used) / quota.daily_generation_limit) * 100)} className="h-1" />
                   </div>
                   <div>
                     <div className="flex justify-between mb-1">
                       <span>Images today</span>
                      <span className="font-medium">{Math.max(0, quota.daily_image_limit - quota.daily_images_used)}</span>
                     </div>
                    <Progress value={Math.max(0, ((quota.daily_image_limit - quota.daily_images_used) / quota.daily_image_limit) * 100)} className="h-1" />
                   </div>
                 </div>
                {quota.monthly_budget_limit && (
                  <div className="mt-2 pt-2 border-t">
                    <div className="flex justify-between mb-1 text-xs">
                      <span>Monthly budget</span>
                      <span className="font-medium">${(quota.monthly_budget_limit - (quota.monthly_spend || 0)).toFixed(2)} remaining</span>
                    </div>
                    <Progress value={Math.max(0, ((quota.monthly_budget_limit - (quota.monthly_spend || 0)) / quota.monthly_budget_limit) * 100)} className="h-1" />
                  </div>
                )}
               </div>
             )}
 
             {/* Prompt */}
             <div className="space-y-2">
               <Label htmlFor="prompt">Content Prompt</Label>
               <Textarea
                 id="prompt"
                 placeholder="Describe what you want your agent to post about... e.g., 'A motivational post about starting a new week with energy and purpose'"
                 value={prompt}
                 onChange={(e) => setPrompt(e.target.value)}
                 className="min-h-[100px]"
               />
               <Button
                 variant="gradient"
                 onClick={generateCaption}
                 disabled={generating || !prompt.trim()}
                 className="w-full"
               >
                 {generating ? (
                   <span className="flex items-center gap-2">
                     <Loader2 className="h-4 w-4 animate-spin" />
                     Generating...
                   </span>
                 ) : (
                   <span className="flex items-center gap-2">
                     <Sparkles className="h-4 w-4" />
                     Generate Caption with AI
                   </span>
                 )}
               </Button>
             </div>
 
             {/* Caption */}
             <div className="space-y-2">
               <Label htmlFor="caption">Caption</Label>
               <Textarea
                 id="caption"
                 placeholder="Your post caption will appear here after generation, or write your own..."
                 value={caption}
                 onChange={(e) => setCaption(e.target.value)}
                 className="min-h-[120px]"
               />
               <p className="text-xs text-muted-foreground text-right">
                 {caption.length} characters
               </p>
             </div>
 
             {/* Preview & Publish */}
             <div className="flex gap-3 pt-4 border-t">
               <Button variant="outline" className="flex-1" disabled>
                 <Eye className="h-4 w-4 mr-2" />
                 Preview
               </Button>
               <Button
                 variant="gradient"
                 className="flex-1"
                 onClick={publishPost}
                 disabled={publishing || !caption.trim()}
               >
                 {publishing ? (
                   <span className="flex items-center gap-2">
                     <Loader2 className="h-4 w-4 animate-spin" />
                     Publishing...
                   </span>
                 ) : (
                   <span className="flex items-center gap-2">
                     <Send className="h-4 w-4" />
                     Publish Now
                   </span>
                 )}
               </Button>
             </div>
           </CardContent>
         </Card>
       </div>
     </AppLayout>
   );
 }