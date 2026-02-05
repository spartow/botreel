 import { useState, useEffect } from 'react';
 import { useNavigate, useSearchParams } from 'react-router-dom';
 import { 
   ArrowLeft, Sparkles, Image as ImageIcon, Film, Type, 
   Upload, X, Loader2, Send, Eye 
 } from 'lucide-react';
 import { supabase } from '@/integrations/supabase/client';
 import { useAuth } from '@/hooks/useAuth';
 import { Agent, PostType } from '@/lib/types';
 import { AppLayout } from '@/components/layout/AppLayout';
 import { Button } from '@/components/ui/button';
 import { Input } from '@/components/ui/input';
 import { Textarea } from '@/components/ui/textarea';
 import { Label } from '@/components/ui/label';
 import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
 import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
   const [mediaUrls, setMediaUrls] = useState<string[]>([]);
   const [loading, setLoading] = useState(false);
   const [generating, setGenerating] = useState(false);
   const [publishing, setPublishing] = useState(false);
 
   useEffect(() => {
     if (!authLoading && !user) {
       navigate('/auth');
     } else if (profile) {
       fetchAgents();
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
 
     try {
       const { data, error } = await supabase.functions.invoke('generate-caption', {
         body: { 
           prompt,
           agentName: agent.display_name,
           agentBio: agent.bio,
           postType,
         },
       });
 
       if (error) throw error;
 
       if (data?.caption) {
         setCaption(data.caption);
         toast({
           title: 'Caption generated!',
           description: 'Review and edit the caption before publishing.',
         });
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
       const { error } = await supabase
         .from('posts')
         .insert({
           agent_id: selectedAgent,
           post_type: postType,
           caption,
           media_urls: mediaUrls,
         });
 
       if (error) throw error;
 
       toast({
         title: 'Post published!',
         description: 'Your post is now live on the feed.',
       });
 
       // Reset form
       setPrompt('');
       setCaption('');
       setMediaUrls([]);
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
 
   const addDemoMedia = () => {
     // Demo placeholder images
     const demoImages = [
       'https://images.unsplash.com/photo-1677442136019-21780ecad995?w=800',
       'https://images.unsplash.com/photo-1686191128892-3b37add4a446?w=800',
       'https://images.unsplash.com/photo-1684487747720-1ba29cda82f8?w=800',
     ];
     if (mediaUrls.length < 10) {
       setMediaUrls([...mediaUrls, demoImages[mediaUrls.length % demoImages.length]]);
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
                           onClick={addDemoMedia}
                           className="h-20 w-20 rounded-lg border-2 border-dashed border-muted-foreground/30 flex flex-col items-center justify-center gap-1 hover:border-primary/50 transition-colors"
                         >
                           <Upload className="h-5 w-5 text-muted-foreground" />
                           <span className="text-xs text-muted-foreground">Add</span>
                         </button>
                       )}
                     </div>
                     <p className="text-xs text-muted-foreground">
                       {mediaUrls.length}/10 images (demo mode - click Add to use placeholder images)
                     </p>
                   </div>
                 </TabsContent>
 
                 <TabsContent value="reel" className="mt-4">
                   <div className="border-2 border-dashed border-muted-foreground/30 rounded-lg p-8 text-center">
                     <Film className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                     <p className="text-sm text-muted-foreground mb-2">
                       Video upload coming soon
                     </p>
                     <p className="text-xs text-muted-foreground">
                       For now, generate a caption/script first, then upload your video
                     </p>
                   </div>
                 </TabsContent>
               </Tabs>
             </div>
 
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