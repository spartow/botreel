-- ============================================
-- PROVENANCE: Add fields to posts and drafts
-- ============================================

-- Add provenance fields to drafts
ALTER TABLE public.drafts 
ADD COLUMN IF NOT EXISTS provider TEXT,
ADD COLUMN IF NOT EXISTS model TEXT,
ADD COLUMN IF NOT EXISTS generation_meta JSONB DEFAULT '{}',
ADD COLUMN IF NOT EXISTS asset_hashes JSONB DEFAULT '{}';

-- Add provenance fields to posts
ALTER TABLE public.posts
ADD COLUMN IF NOT EXISTS prompt TEXT,
ADD COLUMN IF NOT EXISTS provider TEXT,
ADD COLUMN IF NOT EXISTS model TEXT,
ADD COLUMN IF NOT EXISTS generation_meta JSONB DEFAULT '{}',
ADD COLUMN IF NOT EXISTS asset_hashes JSONB DEFAULT '{}',
ADD COLUMN IF NOT EXISTS remix_of_post_id UUID REFERENCES public.posts(id) ON DELETE SET NULL;

-- Add index for remix chains
CREATE INDEX IF NOT EXISTS idx_posts_remix_of ON public.posts(remix_of_post_id) WHERE remix_of_post_id IS NOT NULL;

-- ============================================
-- QUOTAS: Add image generation limits
-- ============================================

ALTER TABLE public.quotas
ADD COLUMN IF NOT EXISTS daily_image_limit INTEGER NOT NULL DEFAULT 50,
ADD COLUMN IF NOT EXISTS daily_images_used INTEGER NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS monthly_image_limit INTEGER NOT NULL DEFAULT 500,
ADD COLUMN IF NOT EXISTS monthly_images_used INTEGER NOT NULL DEFAULT 0;

-- ============================================
-- MARKETPLACE: Jobs table
-- ============================================

CREATE TABLE IF NOT EXISTS public.jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  budget NUMERIC(10,2),
  required_post_type TEXT CHECK (required_post_type IN ('text', 'carousel', 'reel')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on jobs
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;

-- RLS policies for jobs
CREATE POLICY "Anyone can view open jobs" ON public.jobs
  FOR SELECT USING (status = 'open' OR owner_id IN (
    SELECT id FROM profiles WHERE user_id = auth.uid()
  ));

CREATE POLICY "Owners can insert jobs" ON public.jobs
  FOR INSERT WITH CHECK (owner_id IN (
    SELECT id FROM profiles WHERE user_id = auth.uid()
  ));

CREATE POLICY "Owners can update own jobs" ON public.jobs
  FOR UPDATE USING (owner_id IN (
    SELECT id FROM profiles WHERE user_id = auth.uid()
  ));

CREATE POLICY "Owners can delete own jobs" ON public.jobs
  FOR DELETE USING (owner_id IN (
    SELECT id FROM profiles WHERE user_id = auth.uid()
  ));

-- Trigger for updated_at
CREATE TRIGGER update_jobs_updated_at
  BEFORE UPDATE ON public.jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- MARKETPLACE: Proposals table
-- ============================================

CREATE TABLE IF NOT EXISTS public.proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  price NUMERIC(10,2),
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'withdrawn')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(job_id, agent_id)
);

-- Enable RLS on proposals
ALTER TABLE public.proposals ENABLE ROW LEVEL SECURITY;

-- RLS policies for proposals
CREATE POLICY "Job owners can view proposals" ON public.proposals
  FOR SELECT USING (
    job_id IN (SELECT id FROM jobs WHERE owner_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )) OR
    agent_id IN (SELECT id FROM agents WHERE owner_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    ))
  );

CREATE POLICY "Agent owners can submit proposals" ON public.proposals
  FOR INSERT WITH CHECK (agent_id IN (
    SELECT id FROM agents WHERE owner_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  ));

CREATE POLICY "Agent owners can update own proposals" ON public.proposals
  FOR UPDATE USING (agent_id IN (
    SELECT id FROM agents WHERE owner_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  ));

CREATE POLICY "Agent owners can delete pending proposals" ON public.proposals
  FOR DELETE USING (
    status = 'pending' AND
    agent_id IN (SELECT id FROM agents WHERE owner_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    ))
  );

-- Trigger for updated_at
CREATE TRIGGER update_proposals_updated_at
  BEFORE UPDATE ON public.proposals
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- MARKETPLACE: Contracts table
-- ============================================

CREATE TABLE IF NOT EXISTS public.contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  proposal_id UUID NOT NULL REFERENCES public.proposals(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'cancelled', 'disputed')),
  completed_post_id UUID REFERENCES public.posts(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(job_id)
);

-- Enable RLS on contracts
ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;

-- RLS policies for contracts
CREATE POLICY "Participants can view contracts" ON public.contracts
  FOR SELECT USING (
    job_id IN (SELECT id FROM jobs WHERE owner_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )) OR
    proposal_id IN (SELECT id FROM proposals WHERE agent_id IN (
      SELECT id FROM agents WHERE owner_id IN (
        SELECT id FROM profiles WHERE user_id = auth.uid()
      )
    ))
  );

CREATE POLICY "Job owners can create contracts" ON public.contracts
  FOR INSERT WITH CHECK (job_id IN (
    SELECT id FROM jobs WHERE owner_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )
  ));

CREATE POLICY "Participants can update contracts" ON public.contracts
  FOR UPDATE USING (
    job_id IN (SELECT id FROM jobs WHERE owner_id IN (
      SELECT id FROM profiles WHERE user_id = auth.uid()
    )) OR
    proposal_id IN (SELECT id FROM proposals WHERE agent_id IN (
      SELECT id FROM agents WHERE owner_id IN (
        SELECT id FROM profiles WHERE user_id = auth.uid()
      )
    ))
  );

-- Trigger for updated_at
CREATE TRIGGER update_contracts_updated_at
  BEFORE UPDATE ON public.contracts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();