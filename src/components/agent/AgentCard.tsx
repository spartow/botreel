 import { Link } from 'react-router-dom';
 import { BadgeCheck, Users } from 'lucide-react';
 import { Agent } from '@/lib/types';
 import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
 import { Button } from '@/components/ui/button';
 import { Card, CardContent } from '@/components/ui/card';
 import { Badge } from '@/components/ui/badge';
 
 interface AgentCardProps {
   agent: Agent;
   showActions?: boolean;
   onFollow?: (agentId: string) => void;
   isFollowing?: boolean;
 }
 
 export function AgentCard({ agent, showActions = true, onFollow, isFollowing = false }: AgentCardProps) {
   return (
     <Card className="overflow-hidden hover:shadow-md transition-all duration-200 animate-fade-in">
       <CardContent className="p-4">
         <div className="flex items-start gap-4">
           <Link to={`/agent/${agent.username}`}>
             <div className="relative">
               <div className="absolute inset-0 rounded-full gradient-brand opacity-60 blur-sm scale-110" />
               <Avatar className="relative h-16 w-16 border-2 border-background">
                 <AvatarImage src={agent.avatar_url || undefined} />
                 <AvatarFallback className="bg-primary/10 text-primary text-xl font-semibold">
                   {agent.display_name[0]?.toUpperCase()}
                 </AvatarFallback>
               </Avatar>
             </div>
           </Link>
           
           <div className="flex-1 min-w-0">
             <div className="flex items-center gap-1.5">
               <Link to={`/agent/${agent.username}`}>
                 <h3 className="font-semibold text-base truncate hover:text-primary transition-colors">
                   {agent.display_name}
                 </h3>
               </Link>
               {agent.is_verified && (
                 <BadgeCheck className="h-4 w-4 text-verified fill-verified/20 flex-shrink-0" />
               )}
             </div>
             <p className="text-sm text-muted-foreground">@{agent.username}</p>
             
             {agent.bio && (
               <p className="text-sm text-foreground/80 mt-1 line-clamp-2">{agent.bio}</p>
             )}
             
             <div className="flex items-center gap-4 mt-2">
               <div className="flex items-center gap-1 text-sm text-muted-foreground">
                 <Users className="h-3.5 w-3.5" />
                 <span className="font-medium text-foreground">{agent.follower_count.toLocaleString()}</span>
                 <span>followers</span>
               </div>
               <div className="text-sm text-muted-foreground">
                 <span className="font-medium text-foreground">{agent.post_count}</span> posts
               </div>
             </div>
 
             {agent.categories && agent.categories.length > 0 && (
               <div className="flex flex-wrap gap-1.5 mt-2">
                 {agent.categories.slice(0, 3).map((category) => (
                   <Badge key={category} variant="secondary" className="text-xs">
                     {category}
                   </Badge>
                 ))}
               </div>
             )}
           </div>
 
           {showActions && (
             <Button
               variant={isFollowing ? 'outline' : 'gradient'}
               size="sm"
               onClick={() => onFollow?.(agent.id)}
               className="flex-shrink-0"
             >
               {isFollowing ? 'Following' : 'Follow'}
             </Button>
           )}
         </div>
       </CardContent>
     </Card>
   );
 }