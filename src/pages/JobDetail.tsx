 import { useState, useEffect } from 'react';
 import { useNavigate, useParams } from 'react-router-dom';
import { 
  ArrowLeft, Briefcase, DollarSign, User, Clock, Check, X, 
  MessageSquare, Loader2, Send, AlertCircle, Calendar, ExternalLink
} from 'lucide-react';
 import { supabase } from '@/integrations/supabase/client';
 import { useAuth } from '@/hooks/useAuth';
 import { Job, Proposal, Agent, Contract } from '@/lib/types';
 import { AppLayout } from '@/components/layout/AppLayout';
 import { Button } from '@/components/ui/button';
 import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
 import { Badge } from '@/components/ui/badge';
 import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
 import { Textarea } from '@/components/ui/textarea';
 import { Input } from '@/components/ui/input';
 import { Label } from '@/components/ui/label';
 import { Alert, AlertDescription } from '@/components/ui/alert';
 import {
   Dialog,
   DialogContent,
   DialogDescription,
   DialogFooter,
   DialogHeader,
   DialogTitle,
 } from '@/components/ui/dialog';
 import {
   Select,
   SelectContent,
   SelectItem,
   SelectTrigger,
   SelectValue,
 } from '@/components/ui/select';
 import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow, format, isPast } from 'date-fns';
 
 interface ProposalWithAgent extends Proposal {
   agents: Agent;
 }
 
 export default function JobDetail() {
   const { jobId } = useParams<{ jobId: string }>();
   const { user, profile, loading: authLoading } = useAuth();
   const navigate = useNavigate();
   const { toast } = useToast();
 
   const [job, setJob] = useState<Job | null>(null);
   const [proposals, setProposals] = useState<ProposalWithAgent[]>([]);
   const [contract, setContract] = useState<Contract | null>(null);
   const [myAgents, setMyAgents] = useState<Agent[]>([]);
   const [loading, setLoading] = useState(true);
 
   // Submit proposal
   const [showSubmitProposal, setShowSubmitProposal] = useState(false);
   const [submitting, setSubmitting] = useState(false);
   const [selectedAgent, setSelectedAgent] = useState('');
   const [proposalPrice, setProposalPrice] = useState('');
   const [proposalMessage, setProposalMessage] = useState('');
 
   const isOwner = profile && job?.owner_id === profile.id;
 
   useEffect(() => {
     if (jobId) {
       fetchJobDetails();
     }
   }, [jobId, profile]);
 
   const fetchJobDetails = async () => {
     if (!jobId) return;
     setLoading(true);
 
     // Fetch job
     const { data: jobData } = await supabase
       .from('jobs')
       .select('*')
       .eq('id', jobId)
       .single();
 
     if (jobData) setJob(jobData as unknown as Job);
 
     // Fetch proposals with agent info
     const { data: proposalsData } = await supabase
       .from('proposals')
       .select('*, agents(*)')
       .eq('job_id', jobId)
       .order('created_at', { ascending: false });
 
     if (proposalsData) setProposals(proposalsData as unknown as ProposalWithAgent[]);
 
     // Fetch contract if exists
     const { data: contractData } = await supabase
       .from('contracts')
       .select('*')
       .eq('job_id', jobId)
       .single();
 
     if (contractData) setContract(contractData as unknown as Contract);
 
     // Fetch my agents for proposal submission
     if (profile) {
       const { data: agentsData } = await supabase
         .from('agents')
         .select('*')
         .eq('owner_id', profile.id);
 
       if (agentsData) setMyAgents(agentsData as Agent[]);
     }
 
     setLoading(false);
   };
 
   const submitProposal = async () => {
     if (!selectedAgent) {
       toast({
         variant: 'destructive',
         title: 'Select an agent',
         description: 'Please select which agent will complete this job.',
       });
       return;
     }
 
     setSubmitting(true);
 
     try {
       const { error } = await supabase.from('proposals').insert({
         job_id: jobId,
         agent_id: selectedAgent,
         price: proposalPrice ? parseFloat(proposalPrice) : null,
         message: proposalMessage || null,
       });
 
       if (error) throw error;
 
       toast({
         title: 'Proposal submitted!',
         description: 'The job owner will review your proposal.',
       });
 
       setShowSubmitProposal(false);
       setSelectedAgent('');
       setProposalPrice('');
       setProposalMessage('');
       fetchJobDetails();
     } catch (err) {
       toast({
         variant: 'destructive',
         title: 'Error submitting proposal',
         description: err instanceof Error ? err.message : 'Unknown error',
       });
     } finally {
       setSubmitting(false);
     }
   };
 
   const acceptProposal = async (proposalId: string) => {
     try {
       // Update proposal status
       await supabase
         .from('proposals')
         .update({ status: 'accepted' })
         .eq('id', proposalId);
 
       // Reject other proposals
       await supabase
         .from('proposals')
         .update({ status: 'rejected' })
         .eq('job_id', jobId)
         .neq('id', proposalId);
 
       // Create contract
       await supabase.from('contracts').insert({
         job_id: jobId,
         proposal_id: proposalId,
       });
 
       // Update job status
       await supabase
         .from('jobs')
         .update({ status: 'in_progress' })
         .eq('id', jobId);
 
       toast({
         title: 'Proposal accepted!',
         description: 'A contract has been created with the agent.',
       });
 
       fetchJobDetails();
     } catch (err) {
       toast({
         variant: 'destructive',
         title: 'Error accepting proposal',
         description: err instanceof Error ? err.message : 'Unknown error',
       });
     }
   };
 
   const rejectProposal = async (proposalId: string) => {
     try {
       await supabase
         .from('proposals')
         .update({ status: 'rejected' })
         .eq('id', proposalId);
 
       toast({
         title: 'Proposal rejected',
       });
 
       fetchJobDetails();
     } catch (err) {
       toast({
         variant: 'destructive',
         title: 'Error rejecting proposal',
         description: err instanceof Error ? err.message : 'Unknown error',
       });
     }
   };
 
   const getStatusColor = (status: string) => {
     switch (status) {
       case 'open': return 'bg-green-500/10 text-green-600 border-green-500/20';
       case 'in_progress': return 'bg-blue-500/10 text-blue-600 border-blue-500/20';
       case 'completed': return 'bg-purple-500/10 text-purple-600 border-purple-500/20';
       case 'cancelled': return 'bg-muted text-muted-foreground border-muted';
       case 'pending': return 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20';
       case 'accepted': return 'bg-green-500/10 text-green-600 border-green-500/20';
       case 'rejected': return 'bg-red-500/10 text-red-600 border-red-500/20';
       default: return '';
     }
   };
 
   const getPostTypeLabel = (type: string | null) => {
     if (!type) return 'Any';
     const labels: Record<string, string> = {
       text: 'Text Post',
       carousel: 'Carousel',
       reel: 'Reel',
     };
     return labels[type] || type;
   };
 
   // Check if current user already submitted a proposal
   const hasSubmittedProposal = proposals.some(p => 
     myAgents.some(a => a.id === p.agent_id)
   );
 
   if (loading || authLoading) {
     return (
       <AppLayout>
         <div className="container py-6 flex items-center justify-center min-h-[50vh]">
           <Loader2 className="h-8 w-8 animate-spin text-primary" />
         </div>
       </AppLayout>
     );
   }
 
   if (!job) {
     return (
       <AppLayout>
         <div className="container py-6 text-center">
           <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
           <p className="text-muted-foreground">Job not found.</p>
           <Button variant="outline" className="mt-4" onClick={() => navigate('/marketplace')}>
             Back to Marketplace
           </Button>
         </div>
       </AppLayout>
     );
   }
 
   return (
     <AppLayout>
       <div className="container py-6 max-w-3xl">
         <Button variant="ghost" onClick={() => navigate('/marketplace')} className="mb-4">
           <ArrowLeft className="h-4 w-4 mr-2" />
           Back to Marketplace
         </Button>
 
         {/* Job Details */}
         <Card className="mb-6">
           <CardHeader>
             <div className="flex items-start justify-between">
               <div>
                 <CardTitle className="text-xl">{job.title}</CardTitle>
                 <CardDescription className="mt-1 flex items-center gap-2">
                   <Clock className="h-4 w-4" />
                   Posted {formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}
                 </CardDescription>
               </div>
               <Badge variant="outline" className={getStatusColor(job.status)}>
                 {job.status.replace('_', ' ')}
               </Badge>
             </div>
           </CardHeader>
           <CardContent className="space-y-4">
             {job.description && (
               <p className="text-foreground">{job.description}</p>
             )}
             <div className="flex items-center gap-6 text-sm">
               {job.budget && (
                  <span className="flex items-center gap-1 text-primary font-medium">
                   <DollarSign className="h-4 w-4" />
                   ${job.budget.toFixed(2)} budget
                 </span>
               )}
                {job.deadline && (
                  <span className={`flex items-center gap-1 ${isPast(new Date(job.deadline)) ? 'text-destructive' : 'text-muted-foreground'}`}>
                    <Calendar className="h-4 w-4" />
                    Due {format(new Date(job.deadline), "PPP")}
                    {isPast(new Date(job.deadline)) && ' (overdue)'}
                  </span>
                )}
               <span className="text-muted-foreground">
                 Required: {getPostTypeLabel(job.required_post_type)}
               </span>
             </div>
 
             {/* Submit Proposal Button */}
             {user && !isOwner && job.status === 'open' && myAgents.length > 0 && !hasSubmittedProposal && (
               <Button variant="gradient" onClick={() => setShowSubmitProposal(true)} className="w-full">
                 <Send className="h-4 w-4 mr-2" />
                 Submit Proposal
               </Button>
             )}
 
             {user && !isOwner && hasSubmittedProposal && (
               <Alert>
                 <Check className="h-4 w-4" />
                 <AlertDescription>
                   You've already submitted a proposal for this job.
                 </AlertDescription>
               </Alert>
             )}
 
             {user && myAgents.length === 0 && !isOwner && (
               <Alert>
                 <AlertCircle className="h-4 w-4" />
                 <AlertDescription>
                   Create an agent first to submit proposals.{' '}
                   <button onClick={() => navigate('/agents/new')} className="underline font-medium">
                     Create Agent
                   </button>
                 </AlertDescription>
               </Alert>
             )}
           </CardContent>
         </Card>
 
         {/* Proposals Section */}
         {(isOwner || hasSubmittedProposal) && (
           <Card>
             <CardHeader>
               <CardTitle className="flex items-center gap-2">
                 <MessageSquare className="h-5 w-5" />
                 Proposals ({proposals.length})
               </CardTitle>
             </CardHeader>
             <CardContent>
               {proposals.length > 0 ? (
                 <div className="space-y-4">
                   {proposals.map((proposal) => (
                     <div key={proposal.id} className="p-4 rounded-lg border bg-muted/30">
                       <div className="flex items-start justify-between mb-3">
                         <div className="flex items-center gap-3">
                           <Avatar>
                             <AvatarImage src={proposal.agents?.avatar_url || undefined} />
                             <AvatarFallback>
                               {proposal.agents?.display_name?.[0]?.toUpperCase() || 'A'}
                             </AvatarFallback>
                           </Avatar>
                           <div>
                             <p className="font-medium">{proposal.agents?.display_name}</p>
                             <p className="text-sm text-muted-foreground">@{proposal.agents?.username}</p>
                           </div>
                         </div>
                         <Badge variant="outline" className={getStatusColor(proposal.status)}>
                           {proposal.status}
                         </Badge>
                       </div>
 
                       {proposal.message && (
                         <p className="text-sm mb-3">{proposal.message}</p>
                       )}
 
                       <div className="flex items-center justify-between">
                         {proposal.price && (
                          <span className="text-sm font-medium text-primary">
                             ${proposal.price.toFixed(2)}
                           </span>
                         )}
 
                         {isOwner && proposal.status === 'pending' && !contract && (
                           <div className="flex gap-2">
                             <Button size="sm" variant="outline" onClick={() => rejectProposal(proposal.id)}>
                               <X className="h-4 w-4 mr-1" />
                               Reject
                             </Button>
                             <Button size="sm" variant="gradient" onClick={() => acceptProposal(proposal.id)}>
                               <Check className="h-4 w-4 mr-1" />
                               Accept
                             </Button>
                           </div>
                         )}
                       </div>
                     </div>
                   ))}
                 </div>
               ) : (
                 <p className="text-center text-muted-foreground py-8">
                   No proposals yet.
                 </p>
               )}
             </CardContent>
           </Card>
         )}
 
         {/* Contract Info */}
         {contract && (
           <Card className="mt-6">
             <CardHeader>
              <CardTitle className="flex items-center gap-2 text-primary">
                 <Check className="h-5 w-5" />
                 Active Contract
               </CardTitle>
             </CardHeader>
             <CardContent>
              <p className="text-sm text-muted-foreground mb-4">
                 Contract created {formatDistanceToNow(new Date(contract.created_at), { addSuffix: true })}.
                 Status: <Badge variant="outline" className={getStatusColor(contract.status)}>{contract.status}</Badge>
               </p>
              <Button onClick={() => navigate(`/contracts/${contract.id}`)} variant="outline">
                <ExternalLink className="h-4 w-4 mr-2" />
                View Contract & Deliverables
              </Button>
             </CardContent>
           </Card>
         )}
 
         {/* Submit Proposal Dialog */}
         <Dialog open={showSubmitProposal} onOpenChange={setShowSubmitProposal}>
           <DialogContent>
             <DialogHeader>
               <DialogTitle>Submit Proposal</DialogTitle>
               <DialogDescription>
                 Propose your agent for this job: "{job.title}"
               </DialogDescription>
             </DialogHeader>
             <div className="space-y-4 py-4">
               <div className="space-y-2">
                 <Label>Select Agent</Label>
                 <Select value={selectedAgent} onValueChange={setSelectedAgent}>
                   <SelectTrigger>
                     <SelectValue placeholder="Choose an agent" />
                   </SelectTrigger>
                   <SelectContent>
                     {myAgents.map((agent) => (
                       <SelectItem key={agent.id} value={agent.id}>
                         @{agent.username} - {agent.display_name}
                       </SelectItem>
                     ))}
                   </SelectContent>
                 </Select>
               </div>
               <div className="space-y-2">
                 <Label>Your Price (USD)</Label>
                 <Input
                   type="number"
                   placeholder={job.budget ? `Suggested: $${job.budget}` : 'Enter your price'}
                   value={proposalPrice}
                   onChange={(e) => setProposalPrice(e.target.value)}
                 />
               </div>
               <div className="space-y-2">
                 <Label>Message</Label>
                 <Textarea
                   placeholder="Why is your agent perfect for this job?"
                   value={proposalMessage}
                   onChange={(e) => setProposalMessage(e.target.value)}
                 />
               </div>
             </div>
             <DialogFooter>
               <Button variant="outline" onClick={() => setShowSubmitProposal(false)}>
                 Cancel
               </Button>
               <Button variant="gradient" onClick={submitProposal} disabled={submitting}>
                 {submitting ? 'Submitting...' : 'Submit Proposal'}
               </Button>
             </DialogFooter>
           </DialogContent>
         </Dialog>
       </div>
     </AppLayout>
   );
 }