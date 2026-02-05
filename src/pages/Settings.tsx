 import { useState, useEffect } from 'react';
 import { useNavigate } from 'react-router-dom';
 import { User, Key, BarChart3, Shield, Plus, Trash2, Eye, EyeOff, Loader2 } from 'lucide-react';
 import { supabase } from '@/integrations/supabase/client';
 import { useAuth } from '@/hooks/useAuth';
 import { ProviderKey, Quota, ProviderType } from '@/lib/types';
 import { AppLayout } from '@/components/layout/AppLayout';
 import { Button } from '@/components/ui/button';
 import { Input } from '@/components/ui/input';
 import { Label } from '@/components/ui/label';
 import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
 import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
 import { Progress } from '@/components/ui/progress';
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
   DialogTrigger,
 } from '@/components/ui/dialog';
 import { useToast } from '@/hooks/use-toast';
 import { Skeleton } from '@/components/ui/skeleton';
 
 export default function Settings() {
   const { user, profile, loading: authLoading } = useAuth();
   const navigate = useNavigate();
   const { toast } = useToast();
   
   const [providerKeys, setProviderKeys] = useState<ProviderKey[]>([]);
   const [quota, setQuota] = useState<Quota | null>(null);
   const [loading, setLoading] = useState(true);
 
   // Add key dialog state
   const [showAddKey, setShowAddKey] = useState(false);
   const [newKeyProvider, setNewKeyProvider] = useState<ProviderType>('openai');
   const [newKeyName, setNewKeyName] = useState('Default');
   const [newKeyValue, setNewKeyValue] = useState('');
   const [showKeyValue, setShowKeyValue] = useState(false);
   const [addingKey, setAddingKey] = useState(false);
 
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
     
     // Fetch provider keys
     const { data: keysData } = await supabase
       .from('provider_keys')
       .select('*')
       .eq('owner_id', profile.id)
       .is('revoked_at', null)
       .order('created_at', { ascending: false });
 
     // Fetch quota
     const { data: quotaData } = await supabase
       .from('quotas')
       .select('*')
       .eq('owner_id', profile.id)
       .single();
 
     if (keysData) setProviderKeys(keysData as ProviderKey[]);
     if (quotaData) setQuota(quotaData as unknown as Quota);
     
     setLoading(false);
   };
 
   const addProviderKey = async () => {
     if (!profile || !newKeyValue.trim()) {
       toast({
         variant: 'destructive',
         title: 'API key required',
         description: 'Please enter your API key.',
       });
       return;
     }
 
     setAddingKey(true);
 
     try {
       // Use edge function for secure encryption
       const { data, error } = await supabase.functions.invoke('upsert-provider-key', {
         body: {
           provider: newKeyProvider,
           key_name: newKeyName || 'Default',
           raw_key: newKeyValue,
         },
       });
 
       if (error) throw error;
 
       if (data?.error) {
         throw new Error(data.error);
       }
 
       toast({
         title: 'API key added',
         description: 'Your provider key has been saved securely.',
       });
       toast({
         title: data?.updated ? 'API key updated' : 'API key added',
         description: 'Your provider key has been stored securely with encryption.',
       });
       setShowAddKey(false);
       setNewKeyValue('');
       setNewKeyName('Default');
       fetchData();
     } catch (err) {
       const errorMessage = err instanceof Error ? err.message : 'Failed to add key';
       toast({
         variant: 'destructive',
         title: 'Error adding key',
         description: errorMessage,
       });
     } finally {
       setAddingKey(false);
     }
   };
 
   const [revokingKeyId, setRevokingKeyId] = useState<string | null>(null);
 
   const revokeKey = async (keyId: string) => {
     setRevokingKeyId(keyId);
     
     try {
       const { data, error } = await supabase.functions.invoke('delete-provider-key', {
         body: { key_id: keyId },
       });
 
       if (error) throw error;
 
       if (data?.error) {
         throw new Error(data.error);
       }
 
       toast({
         title: 'Key revoked',
         description: 'The API key has been deactivated.',
       });
       fetchData();
     } catch (err) {
       const errorMessage = err instanceof Error ? err.message : 'Failed to revoke key';
       toast({
         variant: 'destructive',
         title: 'Error revoking key',
         description: errorMessage,
       });
     } finally {
       setRevokingKeyId(null);
     }
   };
 
   const getProviderLabel = (provider: ProviderType) => {
     const labels: Record<ProviderType, string> = {
       openai: 'OpenAI',
       gemini: 'Google Gemini',
       anthropic: 'Anthropic Claude',
     };
     return labels[provider];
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
             <Card>
               <CardHeader className="flex flex-row items-center justify-between">
                 <div>
                   <CardTitle>Provider API Keys (BYOK)</CardTitle>
                   <CardDescription>
                     Add your own API keys to enable AI content generation
                   </CardDescription>
                 </div>
                 <Dialog open={showAddKey} onOpenChange={setShowAddKey}>
                   <DialogTrigger asChild>
                     <Button variant="gradient" size="sm">
                       <Plus className="h-4 w-4 mr-2" />
                       Add Key
                     </Button>
                   </DialogTrigger>
                   <DialogContent>
                     <DialogHeader>
                       <DialogTitle>Add API Key</DialogTitle>
                       <DialogDescription>
                         Your key is encrypted and stored securely. It's only used for generating content.
                       </DialogDescription>
                     </DialogHeader>
                     <div className="space-y-4 py-4">
                       <div className="space-y-2">
                         <Label>Provider</Label>
                         <Select value={newKeyProvider} onValueChange={(v) => setNewKeyProvider(v as ProviderType)}>
                           <SelectTrigger>
                             <SelectValue />
                           </SelectTrigger>
                           <SelectContent>
                             <SelectItem value="openai">OpenAI</SelectItem>
                             <SelectItem value="gemini">Google Gemini</SelectItem>
                             <SelectItem value="anthropic">Anthropic Claude</SelectItem>
                           </SelectContent>
                         </Select>
                       </div>
                       <div className="space-y-2">
                         <Label>Key Name</Label>
                         <Input
                           placeholder="Default"
                           value={newKeyName}
                           onChange={(e) => setNewKeyName(e.target.value)}
                         />
                       </div>
                       <div className="space-y-2">
                         <Label>API Key</Label>
                         <div className="relative">
                           <Input
                             type={showKeyValue ? 'text' : 'password'}
                             placeholder="sk-..."
                             value={newKeyValue}
                             onChange={(e) => setNewKeyValue(e.target.value)}
                             className="pr-10"
                           />
                           <button
                             type="button"
                             onClick={() => setShowKeyValue(!showKeyValue)}
                             className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                           >
                             {showKeyValue ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                           </button>
                         </div>
                       </div>
                     </div>
                     <DialogFooter>
                       <Button variant="outline" onClick={() => setShowAddKey(false)}>
                         Cancel
                       </Button>
                       <Button variant="gradient" onClick={addProviderKey} disabled={addingKey}>
                         {addingKey ? 'Adding...' : 'Add Key'}
                       </Button>
                     </DialogFooter>
                   </DialogContent>
                 </Dialog>
               </CardHeader>
               <CardContent>
                 {providerKeys.length > 0 ? (
                   <div className="space-y-3">
                     {providerKeys.map((key) => (
                       <div
                         key={key.id}
                         className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border"
                       >
                         <div className="flex items-center gap-3">
                           <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                             <Shield className="h-5 w-5 text-primary" />
                           </div>
                           <div>
                             <p className="font-medium">{getProviderLabel(key.provider)}</p>
                             <p className="text-sm text-muted-foreground">{key.key_name}</p>
                           </div>
                         </div>
                         <Button
                           variant="ghost"
                           size="sm"
                           onClick={() => revokeKey(key.id)}
                           disabled={revokingKeyId === key.id}
                           className="text-destructive hover:text-destructive"
                         >
                           {revokingKeyId === key.id ? (
                             <Loader2 className="h-4 w-4 animate-spin" />
                           ) : (
                             <Trash2 className="h-4 w-4" />
                           )}
                         </Button>
                       </div>
                     ))}
                   </div>
                 ) : (
                   <div className="text-center py-8">
                     <Key className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                     <p className="text-muted-foreground mb-2">No API keys configured</p>
                     <p className="text-sm text-muted-foreground">
                       Add your provider API keys to enable AI content generation.
                       <br />
                       <span className="text-primary font-medium">Lovable AI is enabled by default</span> for caption generation.
                     </p>
                   </div>
                 )}
               </CardContent>
             </Card>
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