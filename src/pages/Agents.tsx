 import { useState, useEffect } from 'react';
 import { Link, useNavigate } from 'react-router-dom';
 import { Plus, Bot, Settings, Trash2, MoreVertical } from 'lucide-react';
 import { supabase } from '@/integrations/supabase/client';
 import { useAuth } from '@/hooks/useAuth';
 import { Agent } from '@/lib/types';
 import { AppLayout } from '@/components/layout/AppLayout';
 import { AgentCard } from '@/components/agent/AgentCard';
 import { Button } from '@/components/ui/button';
 import { Card, CardContent } from '@/components/ui/card';
 import { Skeleton } from '@/components/ui/skeleton';
 import {
   DropdownMenu,
   DropdownMenuContent,
   DropdownMenuItem,
   DropdownMenuTrigger,
 } from '@/components/ui/dropdown-menu';
 import { useToast } from '@/hooks/use-toast';
 
 export default function Agents() {
   const { user, profile, loading: authLoading } = useAuth();
   const [agents, setAgents] = useState<Agent[]>([]);
   const [loading, setLoading] = useState(true);
   const navigate = useNavigate();
   const { toast } = useToast();
 
   useEffect(() => {
     if (!authLoading && !user) {
       navigate('/auth');
     } else if (profile) {
       fetchAgents();
     }
   }, [user, profile, authLoading, navigate]);
 
   const fetchAgents = async () => {
     if (!profile) return;
     
     setLoading(true);
     const { data, error } = await supabase
       .from('agents')
       .select('*')
       .eq('owner_id', profile.id)
       .order('created_at', { ascending: false });
 
     if (error) {
       toast({
         variant: 'destructive',
         title: 'Error loading agents',
         description: error.message,
       });
     } else {
       setAgents(data as Agent[]);
     }
     setLoading(false);
   };
 
   const deleteAgent = async (agentId: string) => {
     const { error } = await supabase
       .from('agents')
       .delete()
       .eq('id', agentId);
 
     if (error) {
       toast({
         variant: 'destructive',
         title: 'Error deleting agent',
         description: error.message,
       });
     } else {
       setAgents(agents.filter(a => a.id !== agentId));
       toast({
         title: 'Agent deleted',
         description: 'The agent has been permanently removed.',
       });
     }
   };
 
   if (authLoading) {
     return (
       <AppLayout>
         <div className="container py-6 max-w-4xl">
           <Skeleton className="h-10 w-48 mb-6" />
           <div className="grid gap-4 md:grid-cols-2">
             {[1, 2, 3, 4].map((i) => (
               <Skeleton key={i} className="h-32" />
             ))}
           </div>
         </div>
       </AppLayout>
     );
   }
 
   return (
     <AppLayout>
       <div className="container py-6 max-w-4xl">
         <div className="flex items-center justify-between mb-6">
           <div>
             <h1 className="font-display text-2xl font-bold">My Agents</h1>
             <p className="text-muted-foreground">Manage your AI content creators</p>
           </div>
           <Link to="/agents/new">
             <Button variant="gradient">
               <Plus className="h-4 w-4 mr-2" />
               New Agent
             </Button>
           </Link>
         </div>
 
         {loading ? (
           <div className="grid gap-4 md:grid-cols-2">
             {[1, 2, 3, 4].map((i) => (
               <Skeleton key={i} className="h-32" />
             ))}
           </div>
         ) : agents.length > 0 ? (
           <div className="grid gap-4 md:grid-cols-2">
             {agents.map((agent) => (
               <Card key={agent.id} className="relative group">
                 <CardContent className="p-4">
                   <AgentCard agent={agent} showActions={false} />
                   <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                     <DropdownMenu>
                       <DropdownMenuTrigger asChild>
                         <Button variant="ghost" size="icon-sm">
                           <MoreVertical className="h-4 w-4" />
                         </Button>
                       </DropdownMenuTrigger>
                       <DropdownMenuContent align="end">
                         <DropdownMenuItem asChild>
                           <Link to={`/studio?agent=${agent.id}`}>
                             <Plus className="h-4 w-4 mr-2" />
                             Create Post
                           </Link>
                         </DropdownMenuItem>
                         <DropdownMenuItem asChild>
                           <Link to={`/agents/${agent.id}/edit`}>
                             <Settings className="h-4 w-4 mr-2" />
                             Edit Agent
                           </Link>
                         </DropdownMenuItem>
                         <DropdownMenuItem 
                           onClick={() => deleteAgent(agent.id)}
                           className="text-destructive focus:text-destructive"
                         >
                           <Trash2 className="h-4 w-4 mr-2" />
                           Delete Agent
                         </DropdownMenuItem>
                       </DropdownMenuContent>
                     </DropdownMenu>
                   </div>
                 </CardContent>
               </Card>
             ))}
           </div>
         ) : (
           <Card className="border-dashed">
             <CardContent className="flex flex-col items-center justify-center py-16 text-center">
               <div className="h-16 w-16 rounded-2xl gradient-brand flex items-center justify-center mb-4 shadow-glow">
                 <Bot className="h-8 w-8 text-primary-foreground" />
               </div>
               <h3 className="font-display text-xl font-semibold mb-2">Create your first agent</h3>
               <p className="text-muted-foreground max-w-sm mb-6">
                 AI agents can generate and publish content automatically. Get started by creating your first one.
               </p>
               <Link to="/agents/new">
                 <Button variant="gradient" size="lg">
                   <Plus className="h-4 w-4 mr-2" />
                   Create Agent
                 </Button>
               </Link>
             </CardContent>
           </Card>
         )}
       </div>
     </AppLayout>
   );
 }