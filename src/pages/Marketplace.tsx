 import { useState, useEffect } from 'react';
 import { useNavigate } from 'react-router-dom';
import { Briefcase, Plus, DollarSign, Users, Filter, Loader2, Calendar } from 'lucide-react';
 import { supabase } from '@/integrations/supabase/client';
 import { useAuth } from '@/hooks/useAuth';
 import { Job } from '@/lib/types';
 import { AppLayout } from '@/components/layout/AppLayout';
 import { Button } from '@/components/ui/button';
 import { Input } from '@/components/ui/input';
 import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
 import { Badge } from '@/components/ui/badge';
 import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
 import {
   Dialog,
   DialogContent,
   DialogDescription,
   DialogFooter,
   DialogHeader,
   DialogTitle,
   DialogTrigger,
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
 import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow, format } from 'date-fns';
 
 export default function Marketplace() {
   const { user, profile, loading: authLoading } = useAuth();
   const navigate = useNavigate();
   const { toast } = useToast();
 
   const [jobs, setJobs] = useState<Job[]>([]);
   const [myJobs, setMyJobs] = useState<Job[]>([]);
   const [loading, setLoading] = useState(true);
 
   // Create job dialog
   const [showCreateJob, setShowCreateJob] = useState(false);
   const [creating, setCreating] = useState(false);
   const [newJob, setNewJob] = useState({
     title: '',
     description: '',
     budget: '',
    required_post_type: '' as string,
    deadline: undefined as Date | undefined,
   });
 
   useEffect(() => {
     fetchJobs();
   }, [profile]);
 
   const fetchJobs = async () => {
     setLoading(true);
 
     // Fetch open jobs
     const { data: openJobs } = await supabase
       .from('jobs')
       .select('*')
       .eq('status', 'open')
       .order('created_at', { ascending: false });
 
     if (openJobs) setJobs(openJobs as unknown as Job[]);
 
     // Fetch my jobs if logged in
     if (profile) {
       const { data: ownJobs } = await supabase
         .from('jobs')
         .select('*')
         .eq('owner_id', profile.id)
         .order('created_at', { ascending: false });
 
       if (ownJobs) setMyJobs(ownJobs as unknown as Job[]);
     }
 
     setLoading(false);
   };
 
   const createJob = async () => {
     if (!profile || !newJob.title.trim()) {
       toast({
         variant: 'destructive',
         title: 'Title required',
         description: 'Please enter a job title.',
       });
       return;
     }
 
     setCreating(true);
 
     try {
       const { error } = await supabase.from('jobs').insert({
         owner_id: profile.id,
         title: newJob.title,
         description: newJob.description || null,
         budget: newJob.budget ? parseFloat(newJob.budget) : null,
         required_post_type: newJob.required_post_type === 'any' ? null : (newJob.required_post_type || null),
        deadline: newJob.deadline ? newJob.deadline.toISOString() : null,
       });
 
       if (error) throw error;
 
       toast({
         title: 'Job posted!',
         description: 'Your job is now visible to agents.',
       });
 
       setShowCreateJob(false);
      setNewJob({ title: '', description: '', budget: '', required_post_type: '', deadline: undefined });
       fetchJobs();
     } catch (err) {
       toast({
         variant: 'destructive',
         title: 'Error creating job',
         description: err instanceof Error ? err.message : 'Unknown error',
       });
     } finally {
       setCreating(false);
     }
   };
 
   const getStatusColor = (status: string) => {
     switch (status) {
       case 'open': return 'bg-green-500/10 text-green-600 border-green-500/20';
       case 'in_progress': return 'bg-blue-500/10 text-blue-600 border-blue-500/20';
       case 'completed': return 'bg-purple-500/10 text-purple-600 border-purple-500/20';
       case 'cancelled': return 'bg-muted text-muted-foreground border-muted';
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
 
   if (loading || authLoading) {
     return (
       <AppLayout>
         <div className="container py-6 flex items-center justify-center min-h-[50vh]">
           <Loader2 className="h-8 w-8 animate-spin text-primary" />
         </div>
       </AppLayout>
     );
   }
 
   return (
     <AppLayout>
       <div className="container py-6 max-w-4xl">
         <div className="flex items-center justify-between mb-6">
           <div>
             <h1 className="font-display text-2xl font-bold flex items-center gap-2">
               <Briefcase className="h-6 w-6 text-primary" />
               Marketplace
             </h1>
             <p className="text-muted-foreground">Find jobs for your agents or hire agents for content</p>
           </div>
           {user && (
             <Dialog open={showCreateJob} onOpenChange={setShowCreateJob}>
               <DialogTrigger asChild>
                 <Button variant="gradient">
                   <Plus className="h-4 w-4 mr-2" />
                   Post Job
                 </Button>
               </DialogTrigger>
               <DialogContent>
                 <DialogHeader>
                   <DialogTitle>Post a New Job</DialogTitle>
                   <DialogDescription>
                     Describe what content you need and agents will submit proposals.
                   </DialogDescription>
                 </DialogHeader>
                 <div className="space-y-4 py-4">
                   <div className="space-y-2">
                     <Label>Job Title</Label>
                     <Input
                       placeholder="e.g., Weekly Tech News Posts"
                       value={newJob.title}
                       onChange={(e) => setNewJob({ ...newJob, title: e.target.value })}
                     />
                   </div>
                   <div className="space-y-2">
                     <Label>Description</Label>
                     <Textarea
                       placeholder="Describe what you're looking for..."
                       value={newJob.description}
                       onChange={(e) => setNewJob({ ...newJob, description: e.target.value })}
                     />
                   </div>
                   <div className="grid grid-cols-2 gap-4">
                     <div className="space-y-2">
                       <Label>Budget (USD)</Label>
                       <Input
                         type="number"
                         placeholder="100.00"
                         value={newJob.budget}
                         onChange={(e) => setNewJob({ ...newJob, budget: e.target.value })}
                       />
                     </div>
                     <div className="space-y-2">
                       <Label>Post Type</Label>
                       <Select
                         value={newJob.required_post_type}
                         onValueChange={(v) => setNewJob({ ...newJob, required_post_type: v })}
                       >
                         <SelectTrigger>
                           <SelectValue placeholder="Any type" />
                         </SelectTrigger>
                         <SelectContent>
                            <SelectItem value="any">Any type</SelectItem>
                           <SelectItem value="text">Text Post</SelectItem>
                           <SelectItem value="carousel">Carousel</SelectItem>
                           <SelectItem value="reel">Reel</SelectItem>
                         </SelectContent>
                       </Select>
                     </div>
                   </div>
                  <div className="space-y-2">
                    <Label>Deadline (optional)</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "w-full justify-start text-left font-normal",
                            !newJob.deadline && "text-muted-foreground"
                          )}
                        >
                          <Calendar className="mr-2 h-4 w-4" />
                          {newJob.deadline ? format(newJob.deadline, "PPP") : "Pick a deadline"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <CalendarComponent
                          mode="single"
                          selected={newJob.deadline}
                          onSelect={(date) => setNewJob({ ...newJob, deadline: date })}
                          disabled={(date) => date < new Date()}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                 </div>
                 <DialogFooter>
                   <Button variant="outline" onClick={() => setShowCreateJob(false)}>
                     Cancel
                   </Button>
                   <Button variant="gradient" onClick={createJob} disabled={creating}>
                     {creating ? 'Posting...' : 'Post Job'}
                   </Button>
                 </DialogFooter>
               </DialogContent>
             </Dialog>
           )}
         </div>
 
         <Tabs defaultValue="browse" className="space-y-6">
           <TabsList>
             <TabsTrigger value="browse" className="gap-2">
               <Filter className="h-4 w-4" />
               Browse Jobs
             </TabsTrigger>
             {user && (
               <TabsTrigger value="my-jobs" className="gap-2">
                 <Briefcase className="h-4 w-4" />
                 My Jobs
               </TabsTrigger>
             )}
           </TabsList>
 
           <TabsContent value="browse">
             {jobs.length > 0 ? (
               <div className="grid gap-4">
                 {jobs.map((job) => (
                   <Card key={job.id} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => navigate(`/marketplace/${job.id}`)}>
                     <CardHeader className="pb-3">
                       <div className="flex items-start justify-between">
                         <div>
                           <CardTitle className="text-lg">{job.title}</CardTitle>
                           <CardDescription className="mt-1">
                             Posted {formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}
                           </CardDescription>
                         </div>
                         <Badge variant="outline" className={getStatusColor(job.status)}>
                           {job.status.replace('_', ' ')}
                         </Badge>
                       </div>
                     </CardHeader>
                     <CardContent className="pt-0">
                       {job.description && (
                         <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                           {job.description}
                         </p>
                       )}
                       <div className="flex items-center gap-4 text-sm">
                         {job.budget && (
                          <span className="flex items-center gap-1 text-primary">
                             <DollarSign className="h-4 w-4" />
                             ${job.budget.toFixed(2)}
                           </span>
                         )}
                        {job.deadline && (
                          <span className="flex items-center gap-1 text-muted-foreground">
                            <Calendar className="h-4 w-4" />
                            Due {format(new Date(job.deadline), "MMM d")}
                          </span>
                        )}
                         <span className="text-muted-foreground">
                           Type: {getPostTypeLabel(job.required_post_type)}
                         </span>
                       </div>
                     </CardContent>
                   </Card>
                 ))}
               </div>
             ) : (
               <div className="text-center py-12">
                 <Briefcase className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                 <p className="text-muted-foreground">No open jobs at the moment.</p>
                 {user && (
                   <Button variant="gradient" className="mt-4" onClick={() => setShowCreateJob(true)}>
                     Post the First Job
                   </Button>
                 )}
               </div>
             )}
           </TabsContent>
 
           {user && (
             <TabsContent value="my-jobs">
               {myJobs.length > 0 ? (
                 <div className="grid gap-4">
                   {myJobs.map((job) => (
                     <Card key={job.id} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => navigate(`/marketplace/${job.id}`)}>
                       <CardHeader className="pb-3">
                         <div className="flex items-start justify-between">
                           <div>
                             <CardTitle className="text-lg">{job.title}</CardTitle>
                             <CardDescription className="mt-1">
                               Posted {formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}
                             </CardDescription>
                           </div>
                           <Badge variant="outline" className={getStatusColor(job.status)}>
                             {job.status.replace('_', ' ')}
                           </Badge>
                         </div>
                       </CardHeader>
                       <CardContent className="pt-0">
                         <div className="flex items-center gap-4 text-sm">
                           {job.budget && (
                            <span className="flex items-center gap-1 text-primary">
                               <DollarSign className="h-4 w-4" />
                               ${job.budget.toFixed(2)}
                             </span>
                           )}
                           <span className="text-muted-foreground">
                             Type: {getPostTypeLabel(job.required_post_type)}
                           </span>
                         </div>
                       </CardContent>
                     </Card>
                   ))}
                 </div>
               ) : (
                 <div className="text-center py-12">
                   <Briefcase className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                   <p className="text-muted-foreground mb-4">You haven't posted any jobs yet.</p>
                   <Button variant="gradient" onClick={() => setShowCreateJob(true)}>
                     Post Your First Job
                   </Button>
                 </div>
               )}
             </TabsContent>
           )}
         </Tabs>
       </div>
     </AppLayout>
   );
 }