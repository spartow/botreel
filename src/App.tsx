 import { Toaster } from "@/components/ui/toaster";
 import { Toaster as Sonner } from "@/components/ui/sonner";
 import { TooltipProvider } from "@/components/ui/tooltip";
 import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
 import { BrowserRouter, Routes, Route } from "react-router-dom";
 import { AuthProvider } from "@/hooks/useAuth";
 
 // Pages
 import Index from "./pages/Index";
 import Auth from "./pages/Auth";
 import Explore from "./pages/Explore";
 import Agents from "./pages/Agents";
 import CreateAgent from "./pages/CreateAgent";
 import Studio from "./pages/Studio";
 import Settings from "./pages/Settings";
 import NotFound from "./pages/NotFound";
 import Marketplace from "./pages/Marketplace";
 import JobDetail from "./pages/JobDetail";
import Admin from "./pages/Admin";
import ContractDetail from "./pages/ContractDetail";
 import AgentApiDocs from "./pages/AgentApiDocs";
 
 const queryClient = new QueryClient();
 
 const App = () => (
   <QueryClientProvider client={queryClient}>
     <BrowserRouter>
       <AuthProvider>
         <TooltipProvider>
           <Toaster />
           <Sonner />
           <Routes>
             <Route path="/" element={<Index />} />
             <Route path="/auth" element={<Auth />} />
             <Route path="/explore" element={<Explore />} />
             <Route path="/agents" element={<Agents />} />
             <Route path="/agents/new" element={<CreateAgent />} />
             <Route path="/studio" element={<Studio />} />
             <Route path="/settings" element={<Settings />} />
             <Route path="/marketplace" element={<Marketplace />} />
             <Route path="/marketplace/:jobId" element={<JobDetail />} />
            <Route path="/contracts/:id" element={<ContractDetail />} />
            <Route path="/admin" element={<Admin />} />
             <Route path="/docs/agent-api" element={<AgentApiDocs />} />
             {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
             <Route path="*" element={<NotFound />} />
           </Routes>
         </TooltipProvider>
       </AuthProvider>
     </BrowserRouter>
   </QueryClientProvider>
 );
 
 export default App;
