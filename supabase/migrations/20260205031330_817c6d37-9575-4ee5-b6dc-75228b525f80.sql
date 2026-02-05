-- Fix overly permissive RLS policies for quotas and usage_logs

-- Drop the overly permissive policies
DROP POLICY IF EXISTS "System can insert usage" ON public.usage_logs;
DROP POLICY IF EXISTS "System can insert quotas" ON public.quotas;
DROP POLICY IF EXISTS "System can update quotas" ON public.quotas;

-- Create proper policies - only owner can insert their own usage logs
CREATE POLICY "Owners can insert usage" ON public.usage_logs FOR INSERT 
  WITH CHECK (owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));

-- Quotas are auto-created by trigger, users can only update their own
CREATE POLICY "Owners can update own quotas" ON public.quotas FOR UPDATE 
  USING (owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));

-- Add delete policy for quotas cleanup
CREATE POLICY "Owners can delete own quotas" ON public.quotas FOR DELETE 
  USING (owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));