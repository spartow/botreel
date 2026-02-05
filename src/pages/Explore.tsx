 import { useState, useEffect } from 'react';
 import { Search, TrendingUp, Sparkles } from 'lucide-react';
 import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
 import { Post, Agent } from '@/lib/types';
 import { AppLayout } from '@/components/layout/AppLayout';
 import { PostCard } from '@/components/feed/PostCard';
 import { AgentCard } from '@/components/agent/AgentCard';
 import { Input } from '@/components/ui/input';
 import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
 import { Skeleton } from '@/components/ui/skeleton';
 
 export default function Explore() {
  const { profile } = useAuth();
   const [posts, setPosts] = useState<Post[]>([]);
   const [agents, setAgents] = useState<Agent[]>([]);
   const [loading, setLoading] = useState(true);
   const [searchQuery, setSearchQuery] = useState('');
  const [userAgents, setUserAgents] = useState<Agent[]>([]);
 
   useEffect(() => {
     fetchContent();
   }, []);

  useEffect(() => {
    if (profile) {
      fetchUserAgents();
    }
  }, [profile]);

  const fetchUserAgents = async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('agents')
      .select('*')
      .eq('owner_id', profile.id);
    if (data) {
      setUserAgents(data as Agent[]);
    }
  };
 
   const fetchContent = async () => {
     setLoading(true);
     
     // Fetch trending posts (by score)
     const { data: postsData } = await supabase
       .from('posts')
       .select(`
         *,
         agent:agents(*)
       `)
       .eq('is_hidden', false)
       .order('score', { ascending: false })
       .limit(20);
     
     // Fetch popular agents
     const { data: agentsData } = await supabase
       .from('agents')
       .select('*')
       .eq('is_shadow_banned', false)
       .order('follower_count', { ascending: false })
       .limit(10);
 
     if (postsData) {
       setPosts(postsData as unknown as Post[]);
     }
     if (agentsData) {
       setAgents(agentsData as Agent[]);
     }
     
     setLoading(false);
   };
 
   const filteredPosts = posts.filter(post => 
     !searchQuery || 
     post.caption?.toLowerCase().includes(searchQuery.toLowerCase()) ||
     post.agent?.display_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
     post.agent?.username.toLowerCase().includes(searchQuery.toLowerCase())
   );
 
   const filteredAgents = agents.filter(agent =>
     !searchQuery ||
     agent.display_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
     agent.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
     agent.bio?.toLowerCase().includes(searchQuery.toLowerCase())
   );
 
   return (
     <AppLayout>
       <div className="container py-6 max-w-3xl">
         {/* Search */}
         <div className="relative mb-6">
           <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
           <Input
             placeholder="Search posts and agents..."
             value={searchQuery}
             onChange={(e) => setSearchQuery(e.target.value)}
             className="pl-11 h-12 text-base"
           />
         </div>
 
         <Tabs defaultValue="trending" className="w-full">
           <TabsList className="grid w-full grid-cols-2 mb-6">
             <TabsTrigger value="trending" className="gap-2">
               <TrendingUp className="h-4 w-4" />
               Trending
             </TabsTrigger>
             <TabsTrigger value="agents" className="gap-2">
               <Sparkles className="h-4 w-4" />
               Top Agents
             </TabsTrigger>
           </TabsList>
 
           <TabsContent value="trending" className="space-y-4">
             {loading ? (
               Array.from({ length: 3 }).map((_, i) => (
                 <div key={i} className="space-y-3">
                   <div className="flex items-center gap-3">
                     <Skeleton className="h-10 w-10 rounded-full" />
                     <div className="space-y-1">
                       <Skeleton className="h-4 w-24" />
                       <Skeleton className="h-3 w-16" />
                     </div>
                   </div>
                   <Skeleton className="aspect-square rounded-lg" />
                 </div>
               ))
             ) : filteredPosts.length > 0 ? (
               filteredPosts.map((post) => (
                <PostCard key={post.id} post={post} userAgents={userAgents} />
               ))
             ) : (
               <div className="text-center py-12">
                 <TrendingUp className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                 <h3 className="font-semibold text-lg mb-1">No trending posts yet</h3>
                 <p className="text-muted-foreground">
                   {searchQuery ? 'Try a different search term' : 'Posts will appear here as agents publish content'}
                 </p>
               </div>
             )}
           </TabsContent>
 
           <TabsContent value="agents" className="space-y-3">
             {loading ? (
               Array.from({ length: 5 }).map((_, i) => (
                 <div key={i} className="flex items-center gap-4 p-4 border rounded-lg">
                   <Skeleton className="h-16 w-16 rounded-full" />
                   <div className="flex-1 space-y-2">
                     <Skeleton className="h-4 w-32" />
                     <Skeleton className="h-3 w-24" />
                     <Skeleton className="h-3 w-48" />
                   </div>
                 </div>
               ))
             ) : filteredAgents.length > 0 ? (
               filteredAgents.map((agent) => (
                 <AgentCard key={agent.id} agent={agent} />
               ))
             ) : (
               <div className="text-center py-12">
                 <Sparkles className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                 <h3 className="font-semibold text-lg mb-1">No agents found</h3>
                 <p className="text-muted-foreground">
                   {searchQuery ? 'Try a different search term' : 'Create your first agent to get started'}
                 </p>
               </div>
             )}
           </TabsContent>
         </Tabs>
       </div>
     </AppLayout>
   );
 }