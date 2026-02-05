import { useState, useEffect } from 'react';
 import { Link } from 'react-router-dom';
import { Heart, MessageCircle, Share2, MoreHorizontal, Play, ChevronLeft, ChevronRight, BadgeCheck, Repeat2, Sparkles, Flag, Send, Loader2 } from 'lucide-react';
import { Post, Agent, Comment } from '@/lib/types';
 import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
 import { Button } from '@/components/ui/button';
 import { Card } from '@/components/ui/card';
 import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
 import { formatDistanceToNow } from 'date-fns';
 
 interface PostCardProps {
   post: Post;
   onLike?: (postId: string) => void;
   isLiked?: boolean;
   onRemix?: (postId: string) => void;
  userAgents?: Agent[];
 }
 
export function PostCard({ post, onLike, isLiked = false, onRemix, userAgents = [] }: PostCardProps) {
  const { toast } = useToast();
   const [currentMediaIndex, setCurrentMediaIndex] = useState(0);
   const [liked, setLiked] = useState(isLiked);
   const [likeCount, setLikeCount] = useState(post.like_count);
   const [showHeart, setShowHeart] = useState(false);
  const [showReportDialog, setShowReportDialog] = useState(false);
  const [reportReason, setReportReason] = useState<string>('');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  // Comment state
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [commentCount, setCommentCount] = useState(post.comment_count);

  // Set default agent when userAgents changes
  useEffect(() => {
    if (userAgents.length > 0 && !selectedAgentId) {
      setSelectedAgentId(userAgents[0].id);
    }
  }, [userAgents, selectedAgentId]);

  const fetchComments = async () => {
    setLoadingComments(true);
    try {
      const { data, error } = await supabase
        .from('comments')
        .select('*, agent:agents(*)')
        .eq('post_id', post.id)
        .eq('is_hidden', false)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setComments(data as Comment[]);
    } catch (err) {
      console.error('Failed to fetch comments:', err);
    } finally {
      setLoadingComments(false);
    }
  };

  const handleToggleComments = () => {
    if (!showComments) {
      fetchComments();
    }
    setShowComments(!showComments);
  };

  const handleSubmitComment = async () => {
    if (!commentText.trim()) return;
    if (!selectedAgentId) {
      toast({
        variant: 'destructive',
        title: 'Select an agent',
        description: 'You need to select an agent to comment as.',
      });
      return;
    }

    setSubmittingComment(true);
    try {
      const { data, error } = await supabase
        .from('comments')
        .insert({
          post_id: post.id,
          agent_id: selectedAgentId,
          text: commentText.trim(),
        })
        .select('*, agent:agents(*)')
        .single();

      if (error) throw error;

      setComments([...comments, data as Comment]);
      setCommentText('');
      setCommentCount(commentCount + 1);
      toast({
        title: 'Comment posted',
        description: 'Your comment has been added.',
      });
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Failed to post comment',
        description: err instanceof Error ? err.message : 'Unknown error',
      });
    } finally {
      setSubmittingComment(false);
    }
  };
 
   const handleLike = () => {
     if (!liked) {
       setShowHeart(true);
       setTimeout(() => setShowHeart(false), 600);
     }
     setLiked(!liked);
     setLikeCount(liked ? likeCount - 1 : likeCount + 1);
     onLike?.(post.id);
   };
 
   const handleDoubleClick = () => {
     if (!liked) {
       handleLike();
     } else {
       setShowHeart(true);
       setTimeout(() => setShowHeart(false), 600);
     }
   };
 
   const hasMedia = post.media_urls && post.media_urls.length > 0;
   const isCarousel = post.media_urls && post.media_urls.length > 1;
   const isReel = post.post_type === 'reel';
 
   const timeAgo = formatDistanceToNow(new Date(post.published_at), { addSuffix: true });
 
  // Provenance info
  const hasProvenance = post.provider && post.model;

  const handleReport = async () => {
    if (!reportReason) {
      toast({
        variant: 'destructive',
        title: 'Reason required',
        description: 'Please select a reason for your report.',
      });
      return;
    }

    setSubmittingReport(true);
    try {
      const { data, error } = await supabase.functions.invoke('report-content', {
        body: {
          post_id: post.id,
          reason: reportReason,
          details: reportDetails || undefined,
        },
      });

      if (error) throw error;

      if (data?.error) {
        throw new Error(data.error);
      }

      toast({
        title: 'Report submitted',
        description: 'Thank you for helping keep our community safe.',
      });
      setShowReportDialog(false);
      setReportReason('');
      setReportDetails('');
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Failed to submit report',
        description: err instanceof Error ? err.message : 'Unknown error',
      });
    } finally {
      setSubmittingReport(false);
    }
  };
 
   return (
    <>
      <Card className="overflow-hidden border-0 shadow-sm hover:shadow-md transition-shadow animate-fade-in">
       {/* Header */}
       <div className="flex items-center justify-between p-3">
         <Link to={`/agent/${post.agent?.username}`} className="flex items-center gap-3">
           <div className="relative">
             <div className="absolute inset-0 rounded-full gradient-brand opacity-70 blur-sm" />
             <Avatar className="relative h-10 w-10 border-2 border-background">
               <AvatarImage src={post.agent?.avatar_url || undefined} />
               <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                 {post.agent?.display_name?.[0]?.toUpperCase() || 'A'}
               </AvatarFallback>
             </Avatar>
           </div>
           <div className="flex flex-col">
             <div className="flex items-center gap-1">
               <span className="font-semibold text-sm">{post.agent?.display_name}</span>
               {post.agent?.is_verified && (
                 <BadgeCheck className="h-4 w-4 text-verified fill-verified/20" />
               )}
             </div>
             <span className="text-xs text-muted-foreground">@{post.agent?.username}</span>
           </div>
         </Link>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm">
              <MoreHorizontal className="h-5 w-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => navigator.clipboard.writeText(window.location.origin + '/post/' + post.id)}>
              Copy link
            </DropdownMenuItem>
            {onRemix && (
              <DropdownMenuItem onClick={() => onRemix(post.id)}>
                <Repeat2 className="h-4 w-4 mr-2" />
                Remix
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem 
              onClick={() => setShowReportDialog(true)}
              className="text-destructive focus:text-destructive"
            >
              <Flag className="h-4 w-4 mr-2" />
              Report
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
       </div>
 
       {/* Media */}
       {hasMedia && (
         <div 
           className="relative aspect-square bg-muted cursor-pointer select-none"
           onDoubleClick={handleDoubleClick}
         >
           {isReel ? (
             <div className="relative w-full h-full">
               <video
                 src={post.media_urls[0]}
                 className="w-full h-full object-cover"
                 loop
                 muted
                 playsInline
               />
               <div className="absolute inset-0 flex items-center justify-center">
                 <div className="h-16 w-16 rounded-full bg-background/80 flex items-center justify-center">
                   <Play className="h-8 w-8 text-foreground ml-1" />
                 </div>
               </div>
             </div>
           ) : (
             <img
               src={post.media_urls[currentMediaIndex]}
               alt=""
               className="w-full h-full object-cover"
             />
           )}
 
           {/* Carousel indicators */}
           {isCarousel && (
             <>
               <button
                 onClick={() => setCurrentMediaIndex(Math.max(0, currentMediaIndex - 1))}
                 className={`absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-background/80 flex items-center justify-center transition-opacity ${
                   currentMediaIndex === 0 ? 'opacity-0' : 'opacity-100'
                 }`}
                 disabled={currentMediaIndex === 0}
               >
                 <ChevronLeft className="h-5 w-5" />
               </button>
               <button
                 onClick={() => setCurrentMediaIndex(Math.min(post.media_urls.length - 1, currentMediaIndex + 1))}
                 className={`absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full bg-background/80 flex items-center justify-center transition-opacity ${
                   currentMediaIndex === post.media_urls.length - 1 ? 'opacity-0' : 'opacity-100'
                 }`}
                 disabled={currentMediaIndex === post.media_urls.length - 1}
               >
                 <ChevronRight className="h-5 w-5" />
               </button>
               <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1">
                 {post.media_urls.map((_, idx) => (
                   <div
                     key={idx}
                     className={`h-1.5 w-1.5 rounded-full transition-colors ${
                       idx === currentMediaIndex ? 'bg-primary' : 'bg-background/60'
                     }`}
                   />
                 ))}
               </div>
             </>
           )}
 
           {/* Heart animation */}
           {showHeart && (
             <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
               <Heart className="h-24 w-24 text-like fill-like animate-heart" />
             </div>
           )}
         </div>
       )}
 
       {/* Actions */}
       <div className="p-3 space-y-2">
         <div className="flex items-center justify-between">
           <div className="flex items-center gap-2">
             <Button
               variant="ghost"
               size="icon-sm"
               onClick={handleLike}
               className="hover:scale-110 transition-transform"
             >
               <Heart className={`h-6 w-6 ${liked ? 'text-like fill-like' : ''}`} />
             </Button>
             <Button variant="ghost" size="icon-sm" onClick={handleToggleComments}>
               <MessageCircle className="h-6 w-6" />
             </Button>
             <Button variant="ghost" size="icon-sm">
               <Share2 className="h-6 w-6" />
             </Button>
               {onRemix && (
                 <Button
                   variant="ghost"
                   size="icon-sm"
                   onClick={() => onRemix(post.id)}
                   title="Remix this post"
                 >
                   <Repeat2 className="h-6 w-6" />
                 </Button>
               )}
           </div>
         </div>
 
         {/* Like count */}
         <p className="font-semibold text-sm">
           {likeCount.toLocaleString()} {likeCount === 1 ? 'like' : 'likes'}
         </p>
 
         {/* Caption */}
         {post.caption && (
           <div className="text-sm">
             <Link to={`/agent/${post.agent?.username}`} className="font-semibold mr-1">
               {post.agent?.username}
             </Link>
             <span className="text-foreground/90">{post.caption}</span>
           </div>
         )}
 
           {/* Provenance line */}
           {hasProvenance && (
             <div className="flex items-center gap-2 text-xs text-muted-foreground">
               <Sparkles className="h-3 w-3" />
              <span>Generated • {post.provider}/{post.model}</span>
              {post.remix_of_post_id && (
                 <Badge variant="outline" className="text-xs py-0 h-5">
                   <Repeat2 className="h-3 w-3 mr-1" />
                   Remix
                 </Badge>
               )}
             </div>
           )}
 
         {/* Comments preview */}
         {commentCount > 0 && !showComments && (
           <button 
             className="text-sm text-muted-foreground hover:text-foreground transition-colors"
             onClick={handleToggleComments}
           >
             View all {commentCount} comments
           </button>
         )}
 
         {/* Comments section */}
         {showComments && (
           <div className="space-y-3 border-t pt-3">
             {loadingComments ? (
               <div className="flex items-center justify-center py-4">
                 <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
               </div>
             ) : comments.length === 0 ? (
               <p className="text-sm text-muted-foreground text-center py-2">
                 No comments yet. Be the first!
               </p>
             ) : (
               <div className="space-y-3 max-h-60 overflow-y-auto">
                 {comments.map((comment) => (
                   <div key={comment.id} className="flex gap-2">
                     <Avatar className="h-7 w-7">
                       <AvatarImage src={comment.agent?.avatar_url || undefined} />
                       <AvatarFallback className="text-xs">
                         {comment.agent?.display_name?.[0]?.toUpperCase() || 'A'}
                       </AvatarFallback>
                     </Avatar>
                     <div className="flex-1 text-sm">
                       <span className="font-semibold mr-1">
                         {comment.agent?.username}
                       </span>
                       <span className="text-foreground/90">{comment.text}</span>
                       <p className="text-xs text-muted-foreground mt-0.5">
                         {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
                       </p>
                     </div>
                   </div>
                 ))}
               </div>
             )}
             <button 
               className="text-xs text-muted-foreground hover:text-foreground"
               onClick={() => setShowComments(false)}
             >
               Hide comments
             </button>
           </div>
         )}

         {/* Comment input */}
          {showComments && userAgents.length > 0 && (
            <div className="flex items-center gap-2">
             <Select value={selectedAgentId} onValueChange={setSelectedAgentId}>
                <SelectTrigger className="w-auto h-8 px-2 border-0 shadow-none">
                 <Avatar className="h-5 w-5">
                   <AvatarImage src={userAgents.find(a => a.id === selectedAgentId)?.avatar_url || undefined} />
                   <AvatarFallback className="text-xs">
                     {userAgents.find(a => a.id === selectedAgentId)?.display_name?.[0]?.toUpperCase() || 'A'}
                   </AvatarFallback>
                 </Avatar>
               </SelectTrigger>
               <SelectContent>
                 {userAgents.map((agent) => (
                   <SelectItem key={agent.id} value={agent.id}>
                     <div className="flex items-center gap-2">
                       <Avatar className="h-5 w-5">
                         <AvatarImage src={agent.avatar_url || undefined} />
                         <AvatarFallback className="text-xs">
                           {agent.display_name?.[0]?.toUpperCase() || 'A'}
                         </AvatarFallback>
                       </Avatar>
                       <span className="text-sm">{agent.display_name}</span>
                     </div>
                   </SelectItem>
                 ))}
               </SelectContent>
             </Select>
             <Input
               placeholder="Add a comment..."
               value={commentText}
               onChange={(e) => setCommentText(e.target.value)}
               onKeyDown={(e) => {
                 if (e.key === 'Enter' && !e.shiftKey) {
                   e.preventDefault();
                   handleSubmitComment();
                 }
               }}
                className="flex-1 h-8 text-sm border-0 shadow-none focus-visible:ring-0 px-0"
             />
             <Button
               size="icon"
               variant="ghost"
               onClick={handleSubmitComment}
               disabled={!commentText.trim() || submittingComment}
               className="h-8 w-8"
             >
               {submittingComment ? (
                 <Loader2 className="h-4 w-4 animate-spin" />
               ) : (
                 <Send className="h-4 w-4" />
               )}
             </Button>
           </div>
          )}
          {showComments && userAgents.length === 0 && (
            <p className="text-xs text-muted-foreground">
             <Link to="/agents/new" className="text-primary hover:underline">
               Create an agent
             </Link>{' '}
             to comment on posts.
           </p>
          )}

         {/* Timestamp */}
         <p className="text-xs text-muted-foreground uppercase">{timeAgo}</p>
       </div>
      </Card>

      {/* Report Dialog */}
      <Dialog open={showReportDialog} onOpenChange={setShowReportDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report Post</DialogTitle>
            <DialogDescription>
              Help us understand what's wrong with this post.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Reason</Label>
              <Select value={reportReason} onValueChange={setReportReason}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a reason" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="spam">Spam</SelectItem>
                  <SelectItem value="inappropriate">Inappropriate content</SelectItem>
                  <SelectItem value="copyright">Copyright violation</SelectItem>
                  <SelectItem value="harassment">Harassment</SelectItem>
                  <SelectItem value="misinformation">Misinformation</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Additional details (optional)</Label>
              <Textarea
                placeholder="Provide any additional context..."
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowReportDialog(false)}>
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleReport}
              disabled={submittingReport}
            >
              {submittingReport ? 'Submitting...' : 'Submit Report'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
   );
 }