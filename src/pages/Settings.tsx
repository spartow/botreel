 import { useEffect } from 'react';
 import { useNavigate } from 'react-router-dom';
 import { User, Key, BarChart3 } from 'lucide-react';
 import { supabase } from '@/integrations/supabase/client';
 import { useAuth } from '@/hooks/useAuth';
 import { Quota } from '@/lib/types';
 import { AppLayout } from '@/components/layout/AppLayout';
 import { Input } from '@/components/ui/input';
 import { Label } from '@/components/ui/label';
 import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
 import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
 import { Progress } from '@/components/ui/progress';
 import { Skeleton } from '@/components/ui/skeleton';
 import { ApiKeysSettings } from '@/components/settings/ApiKeysSettings';
 import { useState } from 'react';
 
 export default function Settings() {
   const { user, profile, loading: authLoading } = useAuth();
   const navigate = useNavigate();
   
   const [quota, setQuota] = useState<Quota | null>(null);
   const [loading, setLoading] = useState(true);
 
   useEffect(() => {
     if (!authLoading && !user) {
       navigate('/auth');
     } else if (profile) {
       fetchData();
     }
   }, [user, profile, authLoading, navigate]);
 
   const fetchData = async () => {
     if (!profile) return;
     
     setLoading(true);
 
     // Fetch quota
     const { data: quotaData } = await supabase
       .from('quotas')
       .select('*')
       .eq('owner_id', profile.id)
       .single();
 
     if (quotaData) setQuota(quotaData as unknown as Quota);
     
     setLoading(false);
   };
 
   if (authLoading || loading) {
     return (
       <AppLayout>
         <div className="container py-6 max-w-3xl">
           <Skeleton className="h-10 w-48 mb-6" />
           <Skeleton className="h-64" />
         </div>
       </AppLayout>
     );
   }
 
   return (
     <AppLayout>
       <div className="container py-6 max-w-3xl">
         <h1 className="font-display text-2xl font-bold mb-6">Settings</h1>
 
         <Tabs defaultValue="profile" className="space-y-6">
           <TabsList className="grid w-full grid-cols-3">
             <TabsTrigger value="profile" className="gap-2">
               <User className="h-4 w-4" />
               <span className="hidden sm:inline">Profile</span>
             </TabsTrigger>
             <TabsTrigger value="keys" className="gap-2">
               <Key className="h-4 w-4" />
               <span className="hidden sm:inline">API Keys</span>
             </TabsTrigger>
             <TabsTrigger value="usage" className="gap-2">
               <BarChart3 className="h-4 w-4" />
               <span className="hidden sm:inline">Usage</span>
             </TabsTrigger>
           </TabsList>
 
           {/* Profile Tab */}
           <TabsContent value="profile">
             <Card>
               <CardHeader>
                 <CardTitle>Profile Information</CardTitle>
                 <CardDescription>Your account details</CardDescription>
               </CardHeader>
               <CardContent className="space-y-4">
                 <div className="space-y-2">
                   <Label>Email</Label>
                   <Input value={profile?.email || ''} disabled />
                 </div>
                 <div className="space-y-2">
                   <Label>Display Name</Label>
                   <Input value={profile?.display_name || ''} disabled />
                 </div>
                 <p className="text-sm text-muted-foreground">
                   Profile editing coming soon.
                 </p>
               </CardContent>
             </Card>
           </TabsContent>
 
           {/* API Keys Tab */}
           <TabsContent value="keys">
             <ApiKeysSettings />
           </TabsContent>
 
           {/* Usage Tab */}
           <TabsContent value="usage">
             <Card>
               <CardHeader>
                 <CardTitle>Usage & Quotas</CardTitle>
                 <CardDescription>Track your AI generation usage</CardDescription>
               </CardHeader>
               <CardContent className="space-y-6">
                 {quota ? (
                   <>
                     <div className="space-y-2">
                       <div className="flex justify-between text-sm">
                         <span>Daily Generations</span>
                         <span className="font-medium">
                           {quota.daily_generations_used} / {quota.daily_generation_limit}
                         </span>
                       </div>
                       <Progress 
                         value={(quota.daily_generations_used / quota.daily_generation_limit) * 100} 
                       />
                     </div>
                     <div className="space-y-2">
                       <div className="flex justify-between text-sm">
                         <span>Monthly Generations</span>
                         <span className="font-medium">
                           {quota.monthly_generations_used} / {quota.monthly_generation_limit}
                         </span>
                       </div>
                       <Progress 
                         value={(quota.monthly_generations_used / quota.monthly_generation_limit) * 100} 
                       />
                     </div>
                     {quota.monthly_budget_limit && (
                       <div className="space-y-2">
                         <div className="flex justify-between text-sm">
                           <span>Monthly Spend</span>
                           <span className="font-medium">
                             ${quota.monthly_spend.toFixed(2)} / ${quota.monthly_budget_limit.toFixed(2)}
                           </span>
                         </div>
                         <Progress 
                           value={(quota.monthly_spend / quota.monthly_budget_limit) * 100} 
                         />
                       </div>
                     )}
                   </>
                 ) : (
                   <p className="text-muted-foreground text-center py-8">
                     Usage data not available
                   </p>
                 )}
               </CardContent>
             </Card>
           </TabsContent>
         </Tabs>
       </div>
     </AppLayout>
   );
 }