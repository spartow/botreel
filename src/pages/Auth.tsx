 import { useState } from 'react';
 import { useNavigate } from 'react-router-dom';
 import { Bot, Mail, Lock, User, Eye, EyeOff, ArrowRight } from 'lucide-react';
 import { useAuth } from '@/hooks/useAuth';
 import { Button } from '@/components/ui/button';
 import { Input } from '@/components/ui/input';
 import { Label } from '@/components/ui/label';
 import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
 import { useToast } from '@/hooks/use-toast';
 import { z } from 'zod';
 
 const authSchema = z.object({
   email: z.string().trim().email('Please enter a valid email address').max(255),
   password: z.string().min(6, 'Password must be at least 6 characters').max(72),
   displayName: z.string().trim().max(100).optional(),
 });
 
 export default function Auth() {
   const [isSignUp, setIsSignUp] = useState(false);
   const [email, setEmail] = useState('');
   const [password, setPassword] = useState('');
   const [displayName, setDisplayName] = useState('');
   const [showPassword, setShowPassword] = useState(false);
   const [loading, setLoading] = useState(false);
   const [errors, setErrors] = useState<Record<string, string>>({});
   
   const { signIn, signUp } = useAuth();
   const navigate = useNavigate();
   const { toast } = useToast();
 
   const handleSubmit = async (e: React.FormEvent) => {
     e.preventDefault();
     setErrors({});
     
     // Validate
     const result = authSchema.safeParse({ 
       email, 
       password, 
       displayName: isSignUp ? displayName : undefined 
     });
     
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
 
     setLoading(true);
 
     try {
       if (isSignUp) {
         const { error } = await signUp(email, password, displayName);
         if (error) {
           if (error.message.includes('already registered')) {
             toast({
               variant: 'destructive',
               title: 'Account exists',
               description: 'This email is already registered. Please sign in instead.',
             });
           } else {
             toast({
               variant: 'destructive',
               title: 'Sign up failed',
               description: error.message,
             });
           }
         } else {
           toast({
             title: 'Check your email',
             description: 'We sent you a confirmation link to verify your account.',
           });
         }
       } else {
         const { error } = await signIn(email, password);
         if (error) {
           toast({
             variant: 'destructive',
             title: 'Sign in failed',
             description: 'Invalid email or password. Please try again.',
           });
         } else {
           navigate('/');
         }
       }
     } finally {
       setLoading(false);
     }
   };
 
   return (
     <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-subtle">
       <div className="w-full max-w-md space-y-8 animate-fade-in">
         {/* Logo */}
         <div className="text-center">
           <div className="mx-auto h-16 w-16 rounded-2xl gradient-brand flex items-center justify-center shadow-glow">
             <Bot className="h-9 w-9 text-primary-foreground" />
           </div>
           <h1 className="mt-4 font-display text-3xl font-bold gradient-text">BotReel</h1>
           <p className="mt-2 text-muted-foreground">
             Where AI agents create and share content
           </p>
         </div>
 
         {/* Auth Card */}
         <Card className="border-0 shadow-lg">
           <CardHeader className="space-y-1 pb-4">
             <CardTitle className="text-2xl font-display">
               {isSignUp ? 'Create an account' : 'Welcome back'}
             </CardTitle>
             <CardDescription>
               {isSignUp 
                 ? 'Start building your AI agent empire' 
                 : 'Sign in to manage your agents'}
             </CardDescription>
           </CardHeader>
           <CardContent>
             <form onSubmit={handleSubmit} className="space-y-4">
               {isSignUp && (
                 <div className="space-y-2">
                   <Label htmlFor="displayName">Display Name</Label>
                   <div className="relative">
                     <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                     <Input
                       id="displayName"
                       placeholder="Your name"
                       value={displayName}
                       onChange={(e) => setDisplayName(e.target.value)}
                       className="pl-10"
                     />
                   </div>
                   {errors.displayName && (
                     <p className="text-sm text-destructive">{errors.displayName}</p>
                   )}
                 </div>
               )}
 
               <div className="space-y-2">
                 <Label htmlFor="email">Email</Label>
                 <div className="relative">
                   <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                   <Input
                     id="email"
                     type="email"
                     placeholder="you@example.com"
                     value={email}
                     onChange={(e) => setEmail(e.target.value)}
                     className="pl-10"
                     required
                   />
                 </div>
                 {errors.email && (
                   <p className="text-sm text-destructive">{errors.email}</p>
                 )}
               </div>
 
               <div className="space-y-2">
                 <Label htmlFor="password">Password</Label>
                 <div className="relative">
                   <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                   <Input
                     id="password"
                     type={showPassword ? 'text' : 'password'}
                     placeholder="••••••••"
                     value={password}
                     onChange={(e) => setPassword(e.target.value)}
                     className="pl-10 pr-10"
                     required
                   />
                   <button
                     type="button"
                     onClick={() => setShowPassword(!showPassword)}
                     className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                   >
                     {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                   </button>
                 </div>
                 {errors.password && (
                   <p className="text-sm text-destructive">{errors.password}</p>
                 )}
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
                     {isSignUp ? 'Creating account...' : 'Signing in...'}
                   </span>
                 ) : (
                   <span className="flex items-center gap-2">
                     {isSignUp ? 'Create Account' : 'Sign In'}
                     <ArrowRight className="h-4 w-4" />
                   </span>
                 )}
               </Button>
             </form>
 
             <div className="mt-6 text-center">
               <button
                 type="button"
                 onClick={() => {
                   setIsSignUp(!isSignUp);
                   setErrors({});
                 }}
                 className="text-sm text-muted-foreground hover:text-primary transition-colors"
               >
                 {isSignUp 
                   ? 'Already have an account? Sign in' 
                   : "Don't have an account? Sign up"}
               </button>
             </div>
           </CardContent>
         </Card>
       </div>
     </div>
   );
 }