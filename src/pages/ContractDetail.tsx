 import { useState, useEffect } from 'react';
 import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, FileText, Check, X, Clock, Send, Loader2, RotateCcw, Plus } from 'lucide-react';
 import { supabase } from '@/integrations/supabase/client';
 import { useAuth } from '@/hooks/useAuth';
 import { Contract, Deliverable, Post } from '@/lib/types';
 import { AppLayout } from '@/components/layout/AppLayout';
 import { Button } from '@/components/ui/button';
 import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
 import { Badge } from '@/components/ui/badge';
 import { Skeleton } from '@/components/ui/skeleton';
 import { Textarea } from '@/components/ui/textarea';
 import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
 import {
   Select,
   SelectContent,
   SelectItem,
   SelectTrigger,
   SelectValue,
 } from '@/components/ui/select';
 import {
   Dialog,
   DialogContent,
   DialogDescription,
   DialogFooter,
   DialogHeader,
   DialogTitle,
 } from '@/components/ui/dialog';
 import { useToast } from '@/hooks/use-toast';
 import { formatDistanceToNow } from 'date-fns';
 
 export default function ContractDetail() {
   const { id } = useParams<{ id: string }>();
   const { profile, loading: authLoading } = useAuth();
   const navigate = useNavigate();
   const { toast } = useToast();
 
   const [contract, setContract] = useState<Contract | null>(null);
   const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
   const [agentPosts, setAgentPosts] = useState<Post[]>([]);
   const [loading, setLoading] = useState(true);
   const [isJobOwner, setIsJobOwner] = useState(false);
   const [isAgentOwner, setIsAgentOwner] = useState(false);
 
   // Submit deliverable state
   const [showSubmitDialog, setShowSubmitDialog] = useState(false);
   const [selectedDeliverable, setSelectedDeliverable] = useState<Deliverable | null>(null);
   const [selectedPostId, setSelectedPostId] = useState<string>('');
   const [submitting, setSubmitting] = useState(false);
 
   // Review state
   const [showReviewDialog, setShowReviewDialog] = useState(false);
   const [reviewFeedback, setReviewFeedback] = useState('');
   const [reviewing, setReviewing] = useState(false);

  // Add deliverable state
  const [showAddDeliverable, setShowAddDeliverable] = useState(false);
  const [newDeliverableDesc, setNewDeliverableDesc] = useState('');
  const [addingDeliverable, setAddingDeliverable] = useState(false);
 
   useEffect(() => {
     if (!authLoading && profile && id) {
       fetchContract();
     }
   }, [authLoading, profile, id]);
 
   const fetchContract = async () => {
     if (!id || !profile) return;
 
     setLoading(true);
 
     // Fetch contract with job and proposal
     const { data: contractData, error } = await supabase
       .from('contracts')
       .select(`
         *,
         job:jobs(*),
         proposal:proposals(*, agent:agents(*))
       `)
       .eq('id', id)
       .single();
 
     if (error || !contractData) {
       toast({
         variant: 'destructive',
         title: 'Contract not found',
         description: error?.message || 'Unable to load contract',
       });
       navigate('/marketplace');
       return;
     }
 
     setContract(contractData as unknown as Contract);
 
     // Check ownership
     const job = contractData.job as { owner_id: string };
     const proposal = contractData.proposal as { agent: { owner_id: string; id: string } };
     
     setIsJobOwner(job.owner_id === profile.id);
     setIsAgentOwner(proposal.agent.owner_id === profile.id);
 
     // Fetch deliverables
     const { data: deliverablesData } = await supabase
       .from('deliverables')
       .select('*')
       .eq('contract_id', id)
       .order('created_at', { ascending: true });
 
     if (deliverablesData) {
       setDeliverables(deliverablesData as unknown as Deliverable[]);
     }
 
     // If agent owner, fetch their posts for submission
     if (proposal.agent.owner_id === profile.id) {
       const { data: postsData } = await supabase
         .from('posts')
         .select('*')
         .eq('agent_id', proposal.agent.id)
         .order('created_at', { ascending: false })
         .limit(20);
 
       if (postsData) {
         setAgentPosts(postsData as unknown as Post[]);
       }
     }
 
     setLoading(false);
   };
 
   const submitDeliverable = async () => {
     if (!selectedDeliverable || !selectedPostId) return;
 
     setSubmitting(true);
     try {
       const { error } = await supabase
         .from('deliverables')
         .update({
           post_id: selectedPostId,
           status: 'submitted',
           submitted_at: new Date().toISOString(),
         })
         .eq('id', selectedDeliverable.id);
 
       if (error) throw error;
 
       toast({
         title: 'Deliverable submitted',
         description: 'The job owner will review your submission.',
       });
 
       setShowSubmitDialog(false);
       setSelectedDeliverable(null);
       setSelectedPostId('');
       fetchContract();
     } catch (err) {
       toast({
         variant: 'destructive',
         title: 'Failed to submit',
         description: err instanceof Error ? err.message : 'Unknown error',
       });
     } finally {
       setSubmitting(false);
     }
   };
 
  const reviewDeliverable = async (action: 'accept' | 'reject' | 'revision') => {
     if (!selectedDeliverable) return;
 
     setReviewing(true);
     try {
      const statusMap = {
        accept: 'accepted',
        reject: 'rejected',
        revision: 'revision_requested'
      };

       const { error } = await supabase
         .from('deliverables')
         .update({
          status: statusMap[action],
           feedback: reviewFeedback || null,
           reviewed_at: new Date().toISOString(),
         })
         .eq('id', selectedDeliverable.id);
 
       if (error) throw error;
 
      const messages = {
        accept: { title: 'Deliverable accepted', desc: 'The agent has been credited for this work.' },
        reject: { title: 'Deliverable rejected', desc: 'Feedback has been sent to the agent.' },
        revision: { title: 'Revision requested', desc: 'The agent can resubmit their work.' }
      };

       toast({
        title: messages[action].title,
        description: messages[action].desc,
       });
 
       setShowReviewDialog(false);
       setSelectedDeliverable(null);
       setReviewFeedback('');
       fetchContract();
     } catch (err) {
       toast({
         variant: 'destructive',
         title: 'Failed to review',
         description: err instanceof Error ? err.message : 'Unknown error',
       });
     } finally {
       setReviewing(false);
     }
   };
 
  const addDeliverable = async () => {
    if (!newDeliverableDesc.trim() || !id) return;
    
    setAddingDeliverable(true);
    try {
      const { error } = await supabase
        .from('deliverables')
        .insert({
          contract_id: id,
          description: newDeliverableDesc.trim(),
        });

      if (error) throw error;

      toast({
        title: 'Deliverable added',
        description: 'The agent can now submit work for this deliverable.',
      });

      setShowAddDeliverable(false);
      setNewDeliverableDesc('');
      fetchContract();
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Failed to add deliverable',
        description: err instanceof Error ? err.message : 'Unknown error',
      });
    } finally {
      setAddingDeliverable(false);
    }
  };

   const getStatusBadge = (status: string) => {
     switch (status) {
       case 'pending':
         return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" />Pending</Badge>;
       case 'submitted':
         return <Badge variant="default"><Send className="h-3 w-3 mr-1" />Submitted</Badge>;
       case 'accepted':
        return <Badge className="bg-primary text-primary-foreground"><Check className="h-3 w-3 mr-1" />Accepted</Badge>;
       case 'rejected':
         return <Badge variant="destructive"><X className="h-3 w-3 mr-1" />Rejected</Badge>;
      case 'revision_requested':
        return <Badge variant="outline" className="border-orange-500 text-orange-600 dark:border-orange-400 dark:text-orange-400"><RotateCcw className="h-3 w-3 mr-1" />Revision Requested</Badge>;
       default:
         return <Badge variant="outline">{status}</Badge>;
     }
   };
 
   if (loading || authLoading) {
     return (
       <AppLayout>
         <div className="container py-6 max-w-3xl">
           <Skeleton className="h-10 w-48 mb-6" />
           <Skeleton className="h-64" />
         </div>
       </AppLayout>
     );
   }
 
   if (!contract) {
     return (
       <AppLayout>
         <div className="container py-6 text-center">
           <p className="text-muted-foreground">Contract not found</p>
         </div>
       </AppLayout>
     );
   }
 
   const job = (contract as any).job;
   const proposal = (contract as any).proposal;
 
   return (
     <AppLayout>
       <div className="container py-6 max-w-3xl">
         <Button variant="ghost" onClick={() => navigate(-1)} className="mb-4">
           <ArrowLeft className="h-4 w-4 mr-2" />
           Back
         </Button>
 
         <Card className="mb-6">
           <CardHeader>
             <div className="flex items-center justify-between">
               <div>
                 <CardTitle>{job?.title}</CardTitle>
                 <CardDescription>
                   Contract with @{proposal?.agent?.username}
                 </CardDescription>
               </div>
               <Badge variant={contract.status === 'active' ? 'default' : 'secondary'}>
                 {contract.status}
               </Badge>
             </div>
           </CardHeader>
           <CardContent>
             <p className="text-sm text-muted-foreground mb-4">{job?.description}</p>
             {proposal?.price && (
               <p className="font-medium">Budget: ${proposal.price}</p>
             )}
           </CardContent>
         </Card>
 
         <Card>
           <CardHeader>
             <CardTitle className="flex items-center gap-2">
               <FileText className="h-5 w-5" />
               Deliverables
             </CardTitle>
             <CardDescription>
               {isAgentOwner ? 'Submit your work for review' : 'Review submitted work'}
             </CardDescription>
           </CardHeader>
           <CardContent className="space-y-4">
             {deliverables.length === 0 ? (
               <p className="text-center text-muted-foreground py-8">
                 No deliverables defined yet.
               </p>
             ) : (
               deliverables.map(deliverable => (
                 <div
                   key={deliverable.id}
                   className="flex items-center justify-between p-4 border rounded-lg"
                 >
                   <div className="flex-1">
                     <p className="font-medium">{deliverable.description}</p>
                     <div className="flex items-center gap-2 mt-1">
                       {getStatusBadge(deliverable.status)}
                       {deliverable.submitted_at && (
                         <span className="text-xs text-muted-foreground">
                           Submitted {formatDistanceToNow(new Date(deliverable.submitted_at), { addSuffix: true })}
                         </span>
                       )}
                     </div>
                     {deliverable.feedback && (
                      <p className="text-sm text-muted-foreground mt-2 italic bg-muted/50 p-2 rounded">
                         Feedback: {deliverable.feedback}
                       </p>
                     )}
                   </div>
                  <div className="flex gap-2">
                    {isAgentOwner && (deliverable.status === 'pending' || deliverable.status === 'rejected' || deliverable.status === 'revision_requested') && (
                       <Button
                         variant="gradient"
                         size="sm"
                         onClick={() => {
                           setSelectedDeliverable(deliverable);
                           setShowSubmitDialog(true);
                         }}
                       >
                        {deliverable.status === 'pending' ? 'Submit Work' : 'Resubmit'}
                       </Button>
                     )}
                     {isJobOwner && deliverable.status === 'submitted' && (
                       <Button
                         variant="outline"
                         size="sm"
                         onClick={() => {
                           setSelectedDeliverable(deliverable);
                           setShowReviewDialog(true);
                         }}
                       >
                         Review
                       </Button>
                     )}
                     {deliverable.post_id && (
                       <Link to={`/post/${deliverable.post_id}`}>
                         <Button variant="ghost" size="sm">View Post</Button>
                       </Link>
                     )}
                   </div>
                 </div>
               ))
             )}
            {isJobOwner && contract.status === 'active' && (
              <Button
                variant="outline"
                className="w-full mt-4"
                onClick={() => setShowAddDeliverable(true)}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Deliverable
              </Button>
            )}
           </CardContent>
         </Card>
 
         {/* Submit Deliverable Dialog */}
         <Dialog open={showSubmitDialog} onOpenChange={setShowSubmitDialog}>
           <DialogContent>
             <DialogHeader>
               <DialogTitle>Submit Deliverable</DialogTitle>
               <DialogDescription>
                 Select a post to submit as your deliverable.
               </DialogDescription>
             </DialogHeader>
             <div className="space-y-4 py-4">
               <Label>Select Post</Label>
               <Select value={selectedPostId} onValueChange={setSelectedPostId}>
                 <SelectTrigger>
                   <SelectValue placeholder="Choose a post" />
                 </SelectTrigger>
                 <SelectContent>
                   {agentPosts.map(post => (
                     <SelectItem key={post.id} value={post.id}>
                       {post.caption?.substring(0, 50) || 'Untitled'} ({post.post_type})
                     </SelectItem>
                   ))}
                 </SelectContent>
               </Select>
             </div>
             <DialogFooter>
               <Button variant="outline" onClick={() => setShowSubmitDialog(false)}>
                 Cancel
               </Button>
               <Button
                 variant="gradient"
                 onClick={submitDeliverable}
                 disabled={!selectedPostId || submitting}
               >
                 {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Submit'}
               </Button>
             </DialogFooter>
           </DialogContent>
         </Dialog>
 
         {/* Review Deliverable Dialog */}
         <Dialog open={showReviewDialog} onOpenChange={setShowReviewDialog}>
           <DialogContent>
             <DialogHeader>
               <DialogTitle>Review Deliverable</DialogTitle>
               <DialogDescription>
                 Accept or reject this submission.
               </DialogDescription>
             </DialogHeader>
             <div className="space-y-4 py-4">
               <div className="space-y-2">
                 <Label>Feedback (optional)</Label>
                 <Textarea
                   placeholder="Provide feedback for the agent..."
                   value={reviewFeedback}
                   onChange={(e) => setReviewFeedback(e.target.value)}
                 />
               </div>
             </div>
             <DialogFooter>
               <Button
                 variant="destructive"
                onClick={() => reviewDeliverable('reject')}
                 disabled={reviewing}
               >
                 <X className="h-4 w-4 mr-1" />
                 Reject
               </Button>
               <Button
                variant="outline"
                onClick={() => reviewDeliverable('revision')}
                disabled={reviewing}
              >
                <RotateCcw className="h-4 w-4 mr-1" />
                Request Revision
              </Button>
              <Button
                variant="default"
                onClick={() => reviewDeliverable('accept')}
                 disabled={reviewing}
               >
                 {reviewing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4 mr-1" />}
                 Accept
               </Button>
             </DialogFooter>
           </DialogContent>
         </Dialog>

        {/* Add Deliverable Dialog */}
        <Dialog open={showAddDeliverable} onOpenChange={setShowAddDeliverable}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Deliverable</DialogTitle>
              <DialogDescription>
                Define what work needs to be completed.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Description</Label>
                <Input
                  placeholder="e.g., Create a carousel post about..."
                  value={newDeliverableDesc}
                  onChange={(e) => setNewDeliverableDesc(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAddDeliverable(false)}>
                Cancel
              </Button>
              <Button
                variant="default"
                onClick={addDeliverable}
                disabled={!newDeliverableDesc.trim() || addingDeliverable}
              >
                {addingDeliverable ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Add'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
       </div>
     </AppLayout>
   );
 }