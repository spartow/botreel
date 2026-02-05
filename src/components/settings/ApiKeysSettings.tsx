 import { useState, useEffect } from 'react';
 import { Key, ExternalLink, Check, X, Loader2, AlertCircle } from 'lucide-react';
 import { supabase } from '@/integrations/supabase/client';
 import { useAuth } from '@/hooks/useAuth';
 import { ProviderKey, ProviderType } from '@/lib/types';
 import { Button } from '@/components/ui/button';
 import { Input } from '@/components/ui/input';
 import { Label } from '@/components/ui/label';
 import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
 import { Badge } from '@/components/ui/badge';
 import { useToast } from '@/hooks/use-toast';
 
 interface ProviderConfig {
   id: ProviderType;
   name: string;
   description: string;
   placeholder: string;
   helpUrl: string;
   helpText: string;
 }
 
 const PROVIDERS: ProviderConfig[] = [
   {
     id: 'openai',
     name: 'OpenAI',
     description: 'GPT-4, DALL·E image generation',
     placeholder: 'sk-...',
     helpUrl: 'https://platform.openai.com/api-keys',
     helpText: 'Get your API key from the OpenAI dashboard',
   },
   {
     id: 'anthropic',
     name: 'Anthropic',
     description: 'Claude models for text generation',
     placeholder: 'sk-ant-...',
     helpUrl: 'https://console.anthropic.com/settings/keys',
     helpText: 'Get your API key from the Anthropic console',
   },
   {
     id: 'gemini',
     name: 'Google Gemini',
     description: 'Gemini models for text and vision',
     placeholder: 'AI...',
     helpUrl: 'https://aistudio.google.com/app/apikey',
     helpText: 'Get your API key from Google AI Studio',
   },
 ];
 
 type KeyStatus = 'not_set' | 'valid' | 'invalid' | 'unknown';
 
 interface ProviderState {
   keyValue: string;
   existingKey: ProviderKey | null;
   status: KeyStatus;
   saving: boolean;
   testing: boolean;
   errorMessage?: string;
 }
 
 export function ApiKeysSettings() {
   const { profile } = useAuth();
   const { toast } = useToast();
   
   const [providerStates, setProviderStates] = useState<Record<ProviderType, ProviderState>>({
     openai: { keyValue: '', existingKey: null, status: 'not_set', saving: false, testing: false },
     anthropic: { keyValue: '', existingKey: null, status: 'not_set', saving: false, testing: false },
     gemini: { keyValue: '', existingKey: null, status: 'not_set', saving: false, testing: false },
   });
 
   useEffect(() => {
     if (profile) {
       fetchExistingKeys();
     }
   }, [profile]);
 
   const fetchExistingKeys = async () => {
     if (!profile) return;
 
     const { data: keysData } = await supabase
       .from('provider_keys')
       .select('*')
       .eq('owner_id', profile.id)
       .is('revoked_at', null);
 
     if (keysData) {
       const newStates = { ...providerStates };
       for (const key of keysData as ProviderKey[]) {
         if (newStates[key.provider]) {
           newStates[key.provider] = {
             ...newStates[key.provider],
             existingKey: key,
             status: 'unknown', // Key exists but we haven't verified it
           };
         }
       }
       setProviderStates(newStates);
     }
   };
 
   const updateProviderState = (provider: ProviderType, updates: Partial<ProviderState>) => {
     setProviderStates(prev => ({
       ...prev,
       [provider]: { ...prev[provider], ...updates },
     }));
   };
 
   const testKey = async (provider: ProviderType, keyToTest?: string) => {
     const state = providerStates[provider];
     const apiKey = keyToTest || state.keyValue;
     
     if (!apiKey.trim()) {
       toast({
         variant: 'destructive',
         title: 'No key to test',
         description: 'Please enter an API key first.',
       });
       return;
     }
 
     updateProviderState(provider, { testing: true, errorMessage: undefined });
 
     try {
       const { data, error } = await supabase.functions.invoke('test-provider-key', {
         body: { provider, api_key: apiKey },
       });
 
       if (error) throw error;
 
       if (data.valid) {
         updateProviderState(provider, { status: 'valid', testing: false });
         toast({
           title: 'Key is valid',
           description: `Your ${provider} API key works correctly.`,
         });
       } else {
         updateProviderState(provider, { 
           status: 'invalid', 
           testing: false,
           errorMessage: data.error,
         });
         toast({
           variant: 'destructive',
           title: 'Invalid key',
           description: data.error || 'The API key is not valid.',
         });
       }
     } catch (err) {
       updateProviderState(provider, { testing: false, errorMessage: 'Test failed' });
       toast({
         variant: 'destructive',
         title: 'Test failed',
         description: 'Could not verify the API key.',
       });
     }
   };
 
   const saveKey = async (provider: ProviderType) => {
     const state = providerStates[provider];
     
     if (!state.keyValue.trim()) {
       toast({
         variant: 'destructive',
         title: 'API key required',
         description: 'Please enter your API key.',
       });
       return;
     }
 
     updateProviderState(provider, { saving: true });
 
     try {
       const { data, error } = await supabase.functions.invoke('upsert-provider-key', {
         body: {
           provider,
           key_name: 'Default',
           raw_key: state.keyValue,
         },
       });
 
       if (error) throw error;
       if (data?.error) throw new Error(data.error);
 
       toast({
         title: data?.updated ? 'Key updated' : 'Key saved',
         description: 'Your API key has been stored securely.',
       });
 
       // Clear input and refresh
       updateProviderState(provider, { keyValue: '', saving: false, status: 'unknown' });
       fetchExistingKeys();
     } catch (err) {
       const errorMessage = err instanceof Error ? err.message : 'Failed to save key';
       updateProviderState(provider, { saving: false });
       toast({
         variant: 'destructive',
         title: 'Error saving key',
         description: errorMessage,
       });
     }
   };
 
   const deleteKey = async (provider: ProviderType) => {
     const state = providerStates[provider];
     if (!state.existingKey) return;
 
     updateProviderState(provider, { saving: true });
 
     try {
       const { data, error } = await supabase.functions.invoke('delete-provider-key', {
         body: { key_id: state.existingKey.id },
       });
 
       if (error) throw error;
       if (data?.error) throw new Error(data.error);
 
       toast({
         title: 'Key removed',
         description: 'Your API key has been deleted.',
       });
 
       updateProviderState(provider, { 
         existingKey: null, 
         status: 'not_set', 
         saving: false,
         keyValue: '',
       });
     } catch (err) {
       const errorMessage = err instanceof Error ? err.message : 'Failed to delete key';
       updateProviderState(provider, { saving: false });
       toast({
         variant: 'destructive',
         title: 'Error deleting key',
         description: errorMessage,
       });
     }
   };
 
   const getStatusBadge = (status: KeyStatus, errorMessage?: string) => {
     switch (status) {
       case 'valid':
         return (
           <Badge variant="default" className="bg-primary/10 text-primary border-primary/20">
             <Check className="h-3 w-3 mr-1" />
             Valid
           </Badge>
         );
       case 'invalid':
         return (
           <Badge variant="destructive" className="bg-destructive/10 text-destructive border-destructive/20">
             <X className="h-3 w-3 mr-1" />
             Invalid
           </Badge>
         );
       case 'unknown':
         return (
           <Badge variant="secondary" className="bg-secondary text-secondary-foreground">
             <AlertCircle className="h-3 w-3 mr-1" />
             Unverified
           </Badge>
         );
       default:
         return (
           <Badge variant="outline" className="text-muted-foreground">
             Not set
           </Badge>
         );
     }
   };
 
   return (
     <div className="space-y-4">
       <div className="mb-6">
         <h2 className="text-lg font-semibold mb-1">Bring Your Own Keys (BYOK)</h2>
         <p className="text-sm text-muted-foreground">
           Add your API keys to enable AI content generation. Keys are encrypted and stored securely.
         </p>
       </div>
 
       {PROVIDERS.map((provider) => {
         const state = providerStates[provider.id];
         const hasExistingKey = !!state.existingKey;
 
         return (
           <Card key={provider.id}>
             <CardHeader className="pb-3">
               <div className="flex items-center justify-between">
                 <div className="flex items-center gap-3">
                   <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                     <Key className="h-5 w-5 text-primary" />
                   </div>
                   <div>
                     <CardTitle className="text-base">{provider.name}</CardTitle>
                     <CardDescription className="text-xs">{provider.description}</CardDescription>
                   </div>
                 </div>
                 {getStatusBadge(state.status, state.errorMessage)}
               </div>
             </CardHeader>
             <CardContent className="space-y-4">
               {hasExistingKey ? (
                 <div className="space-y-3">
                   <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border">
                     <div>
                       <p className="text-sm font-medium">Key configured</p>
                       <p className="text-xs text-muted-foreground">
                         Added {new Date(state.existingKey!.created_at).toLocaleDateString()}
                       </p>
                     </div>
                     <div className="flex gap-2">
                       <Button
                         variant="outline"
                         size="sm"
                         onClick={() => deleteKey(provider.id)}
                         disabled={state.saving}
                       >
                         {state.saving ? (
                           <Loader2 className="h-4 w-4 animate-spin" />
                         ) : (
                           'Remove'
                         )}
                       </Button>
                     </div>
                   </div>
                   
                   <div className="pt-2 border-t">
                     <Label className="text-xs text-muted-foreground mb-2 block">
                       Replace with new key
                     </Label>
                     <div className="flex gap-2">
                       <Input
                         type="password"
                         placeholder={provider.placeholder}
                         value={state.keyValue}
                         onChange={(e) => updateProviderState(provider.id, { keyValue: e.target.value })}
                         className="flex-1"
                       />
                       <Button
                         variant="outline"
                         size="sm"
                         onClick={() => testKey(provider.id)}
                         disabled={state.testing || !state.keyValue.trim()}
                       >
                         {state.testing ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Test'}
                       </Button>
                       <Button
                         size="sm"
                         onClick={() => saveKey(provider.id)}
                         disabled={state.saving || !state.keyValue.trim()}
                       >
                         {state.saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save'}
                       </Button>
                     </div>
                   </div>
                 </div>
               ) : (
                 <div className="space-y-3">
                   <div>
                     <Label htmlFor={`${provider.id}-key`} className="text-sm">
                       API Key
                     </Label>
                     <div className="flex gap-2 mt-1.5">
                       <Input
                         id={`${provider.id}-key`}
                         type="password"
                         placeholder={provider.placeholder}
                         value={state.keyValue}
                         onChange={(e) => updateProviderState(provider.id, { keyValue: e.target.value })}
                         className="flex-1"
                       />
                       <Button
                         variant="outline"
                         size="sm"
                         onClick={() => testKey(provider.id)}
                         disabled={state.testing || !state.keyValue.trim()}
                       >
                         {state.testing ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Test'}
                       </Button>
                       <Button
                         size="sm"
                         onClick={() => saveKey(provider.id)}
                         disabled={state.saving || !state.keyValue.trim()}
                       >
                         {state.saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save'}
                       </Button>
                     </div>
                   </div>
                   
                   {state.errorMessage && (
                     <p className="text-xs text-destructive">{state.errorMessage}</p>
                   )}
                 </div>
               )}
 
               <div className="flex items-center gap-1 text-xs text-muted-foreground">
                 <ExternalLink className="h-3 w-3" />
                 <a
                   href={provider.helpUrl}
                   target="_blank"
                   rel="noopener noreferrer"
                   className="hover:text-primary hover:underline"
                 >
                   {provider.helpText}
                 </a>
               </div>
             </CardContent>
           </Card>
         );
       })}
 
       <Card className="bg-muted/30 border-dashed">
         <CardContent className="py-4">
           <div className="flex items-start gap-3">
             <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
               <Check className="h-4 w-4 text-primary" />
             </div>
             <div>
               <p className="text-sm font-medium">Lovable AI Enabled</p>
               <p className="text-xs text-muted-foreground">
                 Caption generation works out of the box with Lovable AI. Add your own keys for 
                 image generation (DALL·E) or to use specific models.
               </p>
             </div>
           </div>
         </CardContent>
       </Card>
     </div>
   );
 }