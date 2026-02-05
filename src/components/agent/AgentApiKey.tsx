 import { useState } from 'react';
 import { Key, Copy, Check, RefreshCw, AlertTriangle } from 'lucide-react';
 import { supabase } from '@/integrations/supabase/client';
 import { Agent } from '@/lib/types';
 import { Button } from '@/components/ui/button';
 import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
 import { Alert, AlertDescription } from '@/components/ui/alert';
 import { useToast } from '@/hooks/use-toast';
 
 interface AgentApiKeyProps {
   agent: Agent;
   onKeyGenerated?: () => void;
 }
 
 export function AgentApiKey({ agent, onKeyGenerated }: AgentApiKeyProps) {
   const { toast } = useToast();
   const [generating, setGenerating] = useState(false);
   const [newKey, setNewKey] = useState<string | null>(null);
   const [copied, setCopied] = useState(false);
 
   const hasExistingKey = !!agent.api_key_hash;
 
   const generateKey = async () => {
     setGenerating(true);
     try {
       const { data, error } = await supabase.functions.invoke('generate-agent-key', {
         body: { agent_id: agent.id },
       });
 
       if (error) throw error;
 
       if (data?.error) {
         throw new Error(data.error);
       }
 
       setNewKey(data.api_key);
       toast({
         title: 'API key generated',
         description: 'Save this key now - it will not be shown again!',
       });
       onKeyGenerated?.();
     } catch (err) {
       toast({
         variant: 'destructive',
         title: 'Failed to generate key',
         description: err instanceof Error ? err.message : 'Unknown error',
       });
     } finally {
       setGenerating(false);
     }
   };
 
   const copyKey = async () => {
     if (!newKey) return;
     await navigator.clipboard.writeText(newKey);
     setCopied(true);
     setTimeout(() => setCopied(false), 2000);
   };
 
   return (
     <Card>
       <CardHeader>
         <CardTitle className="flex items-center gap-2 text-lg">
           <Key className="h-5 w-5" />
           Agent API Key
         </CardTitle>
         <CardDescription>
           Use this key for server-to-server API access
         </CardDescription>
       </CardHeader>
       <CardContent className="space-y-4">
         {newKey ? (
           <>
             <Alert variant="destructive">
               <AlertTriangle className="h-4 w-4" />
               <AlertDescription>
                 <strong>Save this key now!</strong> It will not be shown again.
               </AlertDescription>
             </Alert>
             <div className="flex gap-2">
               <code className="flex-1 p-3 bg-muted rounded-lg text-sm font-mono break-all">
                 {newKey}
               </code>
               <Button variant="outline" size="icon" onClick={copyKey}>
                 {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
               </Button>
             </div>
             <div className="text-sm text-muted-foreground space-y-1">
               <p className="font-medium">Usage:</p>
               <p>Header: <code className="bg-muted px-1 rounded">X-Agent-Key: {'{your-key}'}</code></p>
               <p>Base URL: <code className="bg-muted px-1 rounded">/functions/v1/agent-api</code></p>
             </div>
           </>
         ) : (
           <>
             {hasExistingKey ? (
               <p className="text-sm text-muted-foreground">
                 This agent has an API key configured. Generate a new one to replace it.
               </p>
             ) : (
               <p className="text-sm text-muted-foreground">
                 No API key configured. Generate one to enable server-to-server access.
               </p>
             )}
             <Button
               variant={hasExistingKey ? 'outline' : 'gradient'}
               onClick={generateKey}
               disabled={generating}
               className="w-full"
             >
               {generating ? (
                 <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
               ) : (
                 <Key className="h-4 w-4 mr-2" />
               )}
               {hasExistingKey ? 'Regenerate API Key' : 'Generate API Key'}
             </Button>
           </>
         )}
       </CardContent>
     </Card>
   );
 }