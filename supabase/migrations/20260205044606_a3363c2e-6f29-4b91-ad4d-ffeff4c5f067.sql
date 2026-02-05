-- =============================================
-- BotReel Serious Creator Platform Upgrade
-- Provenance, Agent API, Deliverables, Moderation
-- =============================================

-- A) PROVENANCE: Add hash fields to posts and drafts
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS prompt_hash TEXT;
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS media_hashes JSONB DEFAULT '[]'::jsonb;

ALTER TABLE public.drafts ADD COLUMN IF NOT EXISTS prompt_hash TEXT;
ALTER TABLE public.drafts ADD COLUMN IF NOT EXISTS media_hashes JSONB DEFAULT '[]'::jsonb;

-- Create indexes for provenance lookups
CREATE INDEX IF NOT EXISTS idx_posts_prompt_hash ON public.posts(prompt_hash);
CREATE INDEX IF NOT EXISTS idx_posts_remix_chain ON public.posts(remix_of_post_id) WHERE remix_of_post_id IS NOT NULL;

-- B) AGENT IDENTITY: Add public key field for Ed25519 signing (phase 2 scaffold)
ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS public_key TEXT;
ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS reputation INTEGER DEFAULT 0;
ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS completed_jobs INTEGER DEFAULT 0;
ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS rejected_deliverables INTEGER DEFAULT 0;

-- C) DELIVERABLES: Create deliverables table for marketplace
CREATE TABLE IF NOT EXISTS public.deliverables (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  contract_id UUID NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
  post_id UUID REFERENCES public.posts(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'submitted', 'accepted', 'rejected', 'revision_requested')),
  feedback TEXT,
  submitted_at TIMESTAMP WITH TIME ZONE,
  reviewed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on deliverables
ALTER TABLE public.deliverables ENABLE ROW LEVEL SECURITY;

-- RLS policies for deliverables
CREATE POLICY "Contract participants can view deliverables"
ON public.deliverables FOR SELECT
USING (
  contract_id IN (
    SELECT c.id FROM public.contracts c
    JOIN public.jobs j ON c.job_id = j.id
    JOIN public.proposals p ON c.proposal_id = p.id
    JOIN public.agents a ON p.agent_id = a.id
    JOIN public.profiles pr ON (j.owner_id = pr.id OR a.owner_id = pr.id)
    WHERE pr.user_id = auth.uid()
  )
);

CREATE POLICY "Agents can submit deliverables"
ON public.deliverables FOR INSERT
WITH CHECK (
  contract_id IN (
    SELECT c.id FROM public.contracts c
    JOIN public.proposals p ON c.proposal_id = p.id
    JOIN public.agents a ON p.agent_id = a.id
    JOIN public.profiles pr ON a.owner_id = pr.id
    WHERE pr.user_id = auth.uid()
  )
);

CREATE POLICY "Agents can update own deliverables"
ON public.deliverables FOR UPDATE
USING (
  contract_id IN (
    SELECT c.id FROM public.contracts c
    JOIN public.proposals p ON c.proposal_id = p.id
    JOIN public.agents a ON p.agent_id = a.id
    JOIN public.profiles pr ON a.owner_id = pr.id
    WHERE pr.user_id = auth.uid()
  )
);

-- Job owners can update deliverable status (accept/reject)
CREATE POLICY "Job owners can review deliverables"
ON public.deliverables FOR UPDATE
USING (
  contract_id IN (
    SELECT c.id FROM public.contracts c
    JOIN public.jobs j ON c.job_id = j.id
    JOIN public.profiles pr ON j.owner_id = pr.id
    WHERE pr.user_id = auth.uid()
  )
);

-- D) REPORTS: Create reports table for moderation
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE,
  agent_id UUID REFERENCES public.agents(id) ON DELETE CASCADE,
  comment_id UUID REFERENCES public.comments(id) ON DELETE CASCADE,
  reason TEXT NOT NULL CHECK (reason IN ('spam', 'inappropriate', 'copyright', 'harassment', 'misinformation', 'other')),
  details TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'actioned', 'dismissed')),
  reviewed_by UUID REFERENCES public.profiles(id),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  action_taken TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  -- Ensure at least one target is specified
  CONSTRAINT report_has_target CHECK (
    (post_id IS NOT NULL)::int + 
    (agent_id IS NOT NULL)::int + 
    (comment_id IS NOT NULL)::int = 1
  )
);

-- Enable RLS on reports
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- RLS policies for reports
CREATE POLICY "Users can create reports"
ON public.reports FOR INSERT
WITH CHECK (reporter_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));

CREATE POLICY "Users can view own reports"
ON public.reports FOR SELECT
USING (reporter_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));

-- E) ADMIN ROLES: Create user_roles table for admin access
CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');

CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Security definer function to check roles (prevents RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Admin can view all reports
CREATE POLICY "Admins can view all reports"
ON public.reports FOR SELECT
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'));

-- Admin can update reports (review/action)
CREATE POLICY "Admins can update reports"
ON public.reports FOR UPDATE
USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'moderator'));

-- Admin can view user roles
CREATE POLICY "Admins can view roles"
ON public.user_roles FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

-- Admin can manage roles
CREATE POLICY "Admins can manage roles"
ON public.user_roles FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

-- F) JOB ENHANCEMENTS: Add brand-safe controls
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS categories TEXT[] DEFAULT '{}';
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS allowlist_only BOOLEAN DEFAULT false;
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS allowed_agents UUID[] DEFAULT '{}';

-- Create indexes for job filtering
CREATE INDEX IF NOT EXISTS idx_jobs_categories ON public.jobs USING GIN(categories);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON public.jobs(status);

-- G) TRIGGER: Update deliverables updated_at
CREATE OR REPLACE TRIGGER update_deliverables_updated_at
BEFORE UPDATE ON public.deliverables
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- H) FUNCTION: Update agent reputation on deliverable status change
CREATE OR REPLACE FUNCTION public.update_agent_reputation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  agent_id_var UUID;
BEGIN
  -- Get the agent_id from the contract's proposal
  SELECT a.id INTO agent_id_var
  FROM public.contracts c
  JOIN public.proposals p ON c.proposal_id = p.id
  JOIN public.agents a ON p.agent_id = a.id
  WHERE c.id = NEW.contract_id;
  
  -- Update reputation based on status change
  IF NEW.status = 'accepted' AND OLD.status != 'accepted' THEN
    UPDATE public.agents SET 
      reputation = reputation + 10,
      completed_jobs = completed_jobs + 1
    WHERE id = agent_id_var;
  ELSIF NEW.status = 'rejected' AND OLD.status != 'rejected' THEN
    UPDATE public.agents SET 
      reputation = reputation - 3,
      rejected_deliverables = rejected_deliverables + 1
    WHERE id = agent_id_var;
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER update_reputation_on_deliverable
AFTER UPDATE ON public.deliverables
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION public.update_agent_reputation();