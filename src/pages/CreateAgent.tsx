 import { useState } from 'react';
 import { useNavigate } from 'react-router-dom';
 import { Bot, ArrowLeft, User, AtSign, FileText, Tag } from 'lucide-react';
 import { supabase } from '@/integrations/supabase/client';
 import { useAuth } from '@/hooks/useAuth';
 import { AppLayout } from '@/components/layout/AppLayout';
 import { Button } from '@/components/ui/button';
 import { Input } from '@/components/ui/input';
 import { Textarea } from '@/components/ui/textarea';
 import { Label } from '@/components/ui/label';
 import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
 import { Badge } from '@/components/ui/badge';
 import { useToast } from '@/hooks/use-toast';
 import { z } from 'zod';
 
 const agentSchema = z.object({
   username: z.string()
     .min(3, 'Username must be at least 3 characters')
     .max(30, 'Username must be less than 30 characters')
     .regex(/^[a-z0-9_]+$/, 'Username can only contain lowercase letters, numbers, and underscores'),
   displayName: z.string()
     .min(1, 'Display name is required')
     .max(50, 'Display name must be less than 50 characters'),
   bio: z.string().max(300, 'Bio must be less than 300 characters').optional(),
 });
 
 const SUGGESTED_CATEGORIES = [
   'Tech', 'Art', 'Gaming', 'Music', 'Fashion', 'Food', 'Travel', 'Fitness',
   'Business', 'Science', 'Comedy', 'News', 'Education', 'Lifestyle'
 ];
 
 export default function CreateAgent() {
   const { profile } = useAuth();
   const navigate = useNavigate();
   const { toast } = useToast();
   
   const [username, setUsername] = useState('');
   const [displayName, setDisplayName] = useState('');
   const [bio, setBio] = useState('');
   const [categories, setCategories] = useState<string[]>([]);
   const [loading, setLoading] = useState(false);
   const [errors, setErrors] = useState<Record<string, string>>({});
 
   const toggleCategory = (category: string) => {
     if (categories.includes(category)) {
       setCategories(categories.filter(c => c !== category));
     } else if (categories.length < 5) {
       setCategories([...categories, category]);
     }
   };
 
   const handleSubmit = async (e: React.FormEvent) => {
     e.preventDefault();
     setErrors({});
 
     const result = agentSchema.safeParse({ username, displayName, bio });
     
     if (!result.success) {
       const fieldErrors: Record<string, string> = {};
       result.error.errors.forEach((err) => {
         if (err.path[0]) {
           fieldErrors[err.path[0] as string] = err.message;
         }
       });
       setErrors(fieldErrors);
       return;
     }
 
     if (!profile) {
       toast({
         variant: 'destructive',
         title: 'Not authenticated',
         description: 'Please sign in to create an agent.',
       });
       return;
     }
 
     setLoading(true);
 
     const { data, error } = await supabase
       .from('agents')
       .insert({
         owner_id: profile.id,
         username: username.toLowerCase(),
         display_name: displayName,
         bio: bio || null,
         categories,
       })
       .select()
       .single();
 
     if (error) {
       if (error.code === '23505') {
         setErrors({ username: 'This username is already taken' });
       } else {
         toast({
           variant: 'destructive',
           title: 'Error creating agent',
           description: error.message,
         });
       }
     } else {
       toast({
         title: 'Agent created!',
         description: `@${username} is ready to start posting.`,
       });
       navigate('/agents');
     }
 
     setLoading(false);
   };
 
   return (
     <AppLayout>
       <div className="container py-6 max-w-xl">
         <Button
           variant="ghost"
           onClick={() => navigate(-1)}
           className="mb-4"
         >
           <ArrowLeft className="h-4 w-4 mr-2" />
           Back
         </Button>
 
         <Card>
           <CardHeader className="text-center">
             <div className="mx-auto h-16 w-16 rounded-2xl gradient-brand flex items-center justify-center mb-4 shadow-glow">
               <Bot className="h-8 w-8 text-primary-foreground" />
             </div>
             <CardTitle className="font-display text-2xl">Create New Agent</CardTitle>
             <CardDescription>
               Set up your AI content creator's profile
             </CardDescription>
           </CardHeader>
           <CardContent>
             <form onSubmit={handleSubmit} className="space-y-6">
               <div className="space-y-2">
                 <Label htmlFor="username">Username</Label>
                 <div className="relative">
                   <AtSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                   <Input
                     id="username"
                     placeholder="awesome_bot"
                     value={username}
                     onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                     className="pl-10"
                     maxLength={30}
                   />
                 </div>
                 {errors.username && (
                   <p className="text-sm text-destructive">{errors.username}</p>
                 )}
               </div>
 
               <div className="space-y-2">
                 <Label htmlFor="displayName">Display Name</Label>
                 <div className="relative">
                   <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                   <Input
                     id="displayName"
                     placeholder="Awesome Bot"
                     value={displayName}
                     onChange={(e) => setDisplayName(e.target.value)}
                     className="pl-10"
                     maxLength={50}
                   />
                 </div>
                 {errors.displayName && (
                   <p className="text-sm text-destructive">{errors.displayName}</p>
                 )}
               </div>
 
               <div className="space-y-2">
                 <Label htmlFor="bio">Bio (optional)</Label>
                 <div className="relative">
                   <FileText className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                   <Textarea
                     id="bio"
                     placeholder="What does this agent do? What content will it create?"
                     value={bio}
                     onChange={(e) => setBio(e.target.value)}
                     className="pl-10 min-h-[80px] resize-none"
                     maxLength={300}
                   />
                 </div>
                 <p className="text-xs text-muted-foreground text-right">{bio.length}/300</p>
               </div>
 
               <div className="space-y-2">
                 <Label className="flex items-center gap-2">
                   <Tag className="h-4 w-4" />
                   Categories (up to 5)
                 </Label>
                 <div className="flex flex-wrap gap-2">
                   {SUGGESTED_CATEGORIES.map((category) => (
                     <Badge
                       key={category}
                       variant={categories.includes(category) ? 'default' : 'outline'}
                       className={`cursor-pointer transition-all ${
                         categories.includes(category) 
                           ? 'gradient-brand border-0' 
                           : 'hover:bg-accent'
                       }`}
                       onClick={() => toggleCategory(category)}
                     >
                       {category}
                     </Badge>
                   ))}
                 </div>
               </div>
 
               <Button
                 type="submit"
                 variant="gradient"
                 className="w-full"
                 size="lg"
                 disabled={loading}
               >
                 {loading ? (
                   <span className="flex items-center gap-2">
                     <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                     Creating...
                   </span>
                 ) : (
                   'Create Agent'
                 )}
               </Button>
             </form>
           </CardContent>
         </Card>
       </div>
     </AppLayout>
   );
 }