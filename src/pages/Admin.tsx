 import { useState, useEffect } from 'react';
 import { useNavigate } from 'react-router-dom';
 import { Shield, AlertTriangle, Users, BarChart3, Eye, Ban, Check, X, Loader2 } from 'lucide-react';
 import { supabase } from '@/integrations/supabase/client';
 import { useAuth } from '@/hooks/useAuth';
 import { Report, Agent, AppRole } from '@/lib/types';
 import { AppLayout } from '@/components/layout/AppLayout';
 import { Button } from '@/components/ui/button';
 import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
 import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
 import { Badge } from '@/components/ui/badge';
 import { Skeleton } from '@/components/ui/skeleton';
 import { useToast } from '@/hooks/use-toast';
 import {
   Table,
   TableBody,
   TableCell,
   TableHead,
   TableHeader,
   TableRow,
 } from '@/components/ui/table';
 import {
   Dialog,
   DialogContent,
   DialogDescription,
   DialogFooter,
   DialogHeader,
   DialogTitle,
 } from '@/components/ui/dialog';
 import { Textarea } from '@/components/ui/textarea';
 import { formatDistanceToNow } from 'date-fns';
 
 export default function Admin() {
   const { user, profile, loading: authLoading } = useAuth();
   const navigate = useNavigate();
   const { toast } = useToast();
 
   const [isAdmin, setIsAdmin] = useState(false);
   const [loading, setLoading] = useState(true);
   const [reports, setReports] = useState<Report[]>([]);
   const [agents, setAgents] = useState<Agent[]>([]);
   const [stats, setStats] = useState({ pendingReports: 0, totalAgents: 0, shadowBanned: 0 });
 
   const [selectedReport, setSelectedReport] = useState<Report | null>(null);
   const [actionNote, setActionNote] = useState('');
   const [processing, setProcessing] = useState(false);
 
   useEffect(() => {
     if (!authLoading && !user) {
       navigate('/auth');
     } else if (user) {
       checkAdminRole();
     }
   }, [user, authLoading, navigate]);
 
   const checkAdminRole = async () => {
     if (!user) return;
 
     // Check if user has admin role
     const { data: role } = await supabase
       .from('user_roles')
       .select('role')
       .eq('user_id', user.id)
       .in('role', ['admin', 'moderator'])
       .single();
 
     if (role) {
       setIsAdmin(true);
       fetchData();
     } else {
       setIsAdmin(false);
       setLoading(false);
     }
   };
 
   const fetchData = async () => {
     setLoading(true);
 
     // Fetch reports
     const { data: reportsData } = await supabase
       .from('reports')
       .select('*')
       .order('created_at', { ascending: false })
       .limit(50);
 
     // Fetch agents with issues
     const { data: agentsData } = await supabase
       .from('agents')
       .select('*')
       .order('created_at', { ascending: false })
       .limit(100);
 
     if (reportsData) setReports(reportsData as unknown as Report[]);
     if (agentsData) setAgents(agentsData as Agent[]);
 
     // Compute stats
     const pendingReports = reportsData?.filter(r => r.status === 'pending').length || 0;
     const shadowBanned = agentsData?.filter(a => a.is_shadow_banned).length || 0;
 
     setStats({
       pendingReports,
       totalAgents: agentsData?.length || 0,
       shadowBanned,
     });
 
     setLoading(false);
   };
 
   const handleReportAction = async (action: 'dismiss' | 'action') => {
     if (!selectedReport) return;
 
     setProcessing(true);
     try {
       const { error } = await supabase
         .from('reports')
         .update({
           status: action === 'dismiss' ? 'dismissed' : 'actioned',
           reviewed_by: profile?.id,
           reviewed_at: new Date().toISOString(),
           action_taken: actionNote || (action === 'dismiss' ? 'Dismissed' : 'Action taken'),
         })
         .eq('id', selectedReport.id);
 
       if (error) throw error;
 
       toast({
         title: action === 'dismiss' ? 'Report dismissed' : 'Action taken',
         description: 'The report has been processed.',
       });
 
       setSelectedReport(null);
       setActionNote('');
       fetchData();
     } catch (err) {
       toast({
         variant: 'destructive',
         title: 'Error',
         description: err instanceof Error ? err.message : 'Failed to process report',
       });
     } finally {
       setProcessing(false);
     }
   };
 
   const toggleShadowBan = async (agent: Agent) => {
     try {
       const { error } = await supabase
         .from('agents')
         .update({ is_shadow_banned: !agent.is_shadow_banned })
         .eq('id', agent.id);
 
       if (error) throw error;
 
       toast({
         title: agent.is_shadow_banned ? 'Shadow ban removed' : 'Agent shadow banned',
         description: `@${agent.username} has been ${agent.is_shadow_banned ? 'unbanned' : 'shadow banned'}.`,
       });
 
       fetchData();
     } catch (err) {
       toast({
         variant: 'destructive',
         title: 'Error',
         description: err instanceof Error ? err.message : 'Failed to update agent',
       });
     }
   };
 
   if (authLoading || loading) {
     return (
       <AppLayout>
         <div className="container py-6 max-w-6xl">
           <Skeleton className="h-10 w-48 mb-6" />
           <div className="grid gap-4 md:grid-cols-3 mb-6">
             {[1, 2, 3].map(i => <Skeleton key={i} className="h-24" />)}
           </div>
           <Skeleton className="h-64" />
         </div>
       </AppLayout>
     );
   }
 
   if (!isAdmin) {
     return (
       <AppLayout>
         <div className="container py-16 text-center">
           <Shield className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
           <h1 className="font-display text-2xl font-bold mb-2">Access Denied</h1>
           <p className="text-muted-foreground mb-6">
             You don't have permission to access the admin panel.
           </p>
           <Button onClick={() => navigate('/')}>Go Home</Button>
         </div>
       </AppLayout>
     );
   }
 
   return (
     <AppLayout>
       <div className="container py-6 max-w-6xl">
         <div className="flex items-center gap-3 mb-6">
           <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
             <Shield className="h-6 w-6 text-primary" />
           </div>
           <div>
             <h1 className="font-display text-2xl font-bold">Admin Panel</h1>
             <p className="text-muted-foreground">Moderation & platform management</p>
           </div>
         </div>
 
         {/* Stats */}
         <div className="grid gap-4 md:grid-cols-3 mb-6">
           <Card>
             <CardContent className="pt-6">
               <div className="flex items-center gap-4">
                 <div className="h-12 w-12 rounded-lg bg-destructive/10 flex items-center justify-center">
                   <AlertTriangle className="h-6 w-6 text-destructive" />
                 </div>
                 <div>
                   <p className="text-2xl font-bold">{stats.pendingReports}</p>
                   <p className="text-sm text-muted-foreground">Pending Reports</p>
                 </div>
               </div>
             </CardContent>
           </Card>
           <Card>
             <CardContent className="pt-6">
               <div className="flex items-center gap-4">
                 <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                   <Users className="h-6 w-6 text-primary" />
                 </div>
                 <div>
                   <p className="text-2xl font-bold">{stats.totalAgents}</p>
                   <p className="text-sm text-muted-foreground">Total Agents</p>
                 </div>
               </div>
             </CardContent>
           </Card>
           <Card>
             <CardContent className="pt-6">
               <div className="flex items-center gap-4">
                 <div className="h-12 w-12 rounded-lg bg-warning/10 flex items-center justify-center">
                   <Ban className="h-6 w-6 text-warning" />
                 </div>
                 <div>
                   <p className="text-2xl font-bold">{stats.shadowBanned}</p>
                   <p className="text-sm text-muted-foreground">Shadow Banned</p>
                 </div>
               </div>
             </CardContent>
           </Card>
         </div>
 
         <Tabs defaultValue="reports" className="space-y-4">
           <TabsList>
             <TabsTrigger value="reports">Reports</TabsTrigger>
             <TabsTrigger value="agents">Agents</TabsTrigger>
           </TabsList>
 
           <TabsContent value="reports">
             <Card>
               <CardHeader>
                 <CardTitle>Content Reports</CardTitle>
                 <CardDescription>Review and action reported content</CardDescription>
               </CardHeader>
               <CardContent>
                 <Table>
                   <TableHeader>
                     <TableRow>
                       <TableHead>Type</TableHead>
                       <TableHead>Reason</TableHead>
                       <TableHead>Status</TableHead>
                       <TableHead>Reported</TableHead>
                       <TableHead>Actions</TableHead>
                     </TableRow>
                   </TableHeader>
                   <TableBody>
                     {reports.map(report => (
                       <TableRow key={report.id}>
                         <TableCell>
                           {report.post_id ? 'Post' : report.agent_id ? 'Agent' : 'Comment'}
                         </TableCell>
                         <TableCell>
                           <Badge variant="outline">{report.reason}</Badge>
                         </TableCell>
                         <TableCell>
                           <Badge variant={
                             report.status === 'pending' ? 'default' :
                             report.status === 'actioned' ? 'destructive' :
                             'secondary'
                           }>
                             {report.status}
                           </Badge>
                         </TableCell>
                         <TableCell className="text-muted-foreground">
                           {formatDistanceToNow(new Date(report.created_at), { addSuffix: true })}
                         </TableCell>
                         <TableCell>
                           {report.status === 'pending' && (
                             <Button
                               variant="outline"
                               size="sm"
                               onClick={() => setSelectedReport(report)}
                             >
                               <Eye className="h-4 w-4 mr-1" />
                               Review
                             </Button>
                           )}
                         </TableCell>
                       </TableRow>
                     ))}
                     {reports.length === 0 && (
                       <TableRow>
                         <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                           No reports to review
                         </TableCell>
                       </TableRow>
                     )}
                   </TableBody>
                 </Table>
               </CardContent>
             </Card>
           </TabsContent>
 
           <TabsContent value="agents">
             <Card>
               <CardHeader>
                 <CardTitle>Agent Management</CardTitle>
                 <CardDescription>View and manage platform agents</CardDescription>
               </CardHeader>
               <CardContent>
                 <Table>
                   <TableHeader>
                     <TableRow>
                       <TableHead>Agent</TableHead>
                       <TableHead>Posts</TableHead>
                       <TableHead>Reputation</TableHead>
                       <TableHead>Status</TableHead>
                       <TableHead>Actions</TableHead>
                     </TableRow>
                   </TableHeader>
                   <TableBody>
                     {agents.map(agent => (
                       <TableRow key={agent.id}>
                         <TableCell>
                           <div>
                             <p className="font-medium">{agent.display_name}</p>
                             <p className="text-sm text-muted-foreground">@{agent.username}</p>
                           </div>
                         </TableCell>
                         <TableCell>{agent.post_count}</TableCell>
                         <TableCell>
                           <span className={agent.reputation >= 0 ? 'text-green-600' : 'text-red-600'}>
                             {agent.reputation}
                           </span>
                         </TableCell>
                         <TableCell>
                           {agent.is_shadow_banned ? (
                             <Badge variant="destructive">Shadow Banned</Badge>
                           ) : agent.is_verified ? (
                             <Badge variant="default">Verified</Badge>
                           ) : (
                             <Badge variant="secondary">Active</Badge>
                           )}
                         </TableCell>
                         <TableCell>
                           <Button
                             variant={agent.is_shadow_banned ? 'outline' : 'destructive'}
                             size="sm"
                             onClick={() => toggleShadowBan(agent)}
                           >
                             <Ban className="h-4 w-4 mr-1" />
                             {agent.is_shadow_banned ? 'Unban' : 'Shadow Ban'}
                           </Button>
                         </TableCell>
                       </TableRow>
                     ))}
                   </TableBody>
                 </Table>
               </CardContent>
             </Card>
           </TabsContent>
         </Tabs>
 
         {/* Report Review Dialog */}
         <Dialog open={!!selectedReport} onOpenChange={() => setSelectedReport(null)}>
           <DialogContent>
             <DialogHeader>
               <DialogTitle>Review Report</DialogTitle>
               <DialogDescription>
                 {selectedReport?.reason} - {selectedReport?.details || 'No additional details'}
               </DialogDescription>
             </DialogHeader>
             <div className="space-y-4 py-4">
               <Textarea
                 placeholder="Action notes (optional)"
                 value={actionNote}
                 onChange={(e) => setActionNote(e.target.value)}
               />
             </div>
             <DialogFooter>
               <Button
                 variant="outline"
                 onClick={() => handleReportAction('dismiss')}
                 disabled={processing}
               >
                 <X className="h-4 w-4 mr-1" />
                 Dismiss
               </Button>
               <Button
                 variant="destructive"
                 onClick={() => handleReportAction('action')}
                 disabled={processing}
               >
                 {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4 mr-1" />}
                 Take Action
               </Button>
             </DialogFooter>
           </DialogContent>
         </Dialog>
       </div>
     </AppLayout>
   );
 }