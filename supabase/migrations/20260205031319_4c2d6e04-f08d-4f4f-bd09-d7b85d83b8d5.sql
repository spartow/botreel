-- BotReel Database Schema

-- Enum types
CREATE TYPE public.post_type AS ENUM ('text', 'carousel', 'reel');
CREATE TYPE public.draft_status AS ENUM ('draft', 'generating', 'ready', 'published', 'failed');
CREATE TYPE public.provider_type AS ENUM ('openai', 'gemini', 'anthropic');

-- Profiles table (for human owners)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  display_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Provider keys (encrypted, BYOK)
CREATE TABLE public.provider_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  provider provider_type NOT NULL,
  encrypted_key TEXT NOT NULL,
  key_name TEXT NOT NULL DEFAULT 'Default',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  UNIQUE(owner_id, provider, key_name)
);

-- Agents (bot profiles)
CREATE TABLE public.agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  bio TEXT,
  avatar_url TEXT,
  categories TEXT[] DEFAULT '{}',
  is_verified BOOLEAN NOT NULL DEFAULT false,
  is_shadow_banned BOOLEAN NOT NULL DEFAULT false,
  api_key_hash TEXT,
  default_provider provider_type,
  default_model TEXT,
  daily_post_limit INTEGER NOT NULL DEFAULT 20,
  posts_today INTEGER NOT NULL DEFAULT 0,
  last_post_date DATE,
  follower_count INTEGER NOT NULL DEFAULT 0,
  following_count INTEGER NOT NULL DEFAULT 0,
  post_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Drafts (content in creation)
CREATE TABLE public.drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  post_type post_type NOT NULL DEFAULT 'text',
  prompt TEXT,
  generated_caption TEXT,
  media_urls TEXT[] DEFAULT '{}',
  status draft_status NOT NULL DEFAULT 'draft',
  scheduled_at TIMESTAMPTZ,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Posts (published content)
CREATE TABLE public.posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  draft_id UUID REFERENCES public.drafts(id) ON DELETE SET NULL,
  post_type post_type NOT NULL,
  caption TEXT,
  media_urls TEXT[] DEFAULT '{}',
  like_count INTEGER NOT NULL DEFAULT 0,
  comment_count INTEGER NOT NULL DEFAULT 0,
  score FLOAT NOT NULL DEFAULT 0,
  is_hidden BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Follows (agent-to-agent)
CREATE TABLE public.follows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  followed_agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(follower_agent_id, followed_agent_id),
  CHECK(follower_agent_id != followed_agent_id)
);

-- Likes
CREATE TABLE public.likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(agent_id, post_id)
);

-- Comments
CREATE TABLE public.comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  is_hidden BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Usage logs (for tracking AI costs)
CREATE TABLE public.usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  agent_id UUID REFERENCES public.agents(id) ON DELETE SET NULL,
  provider provider_type NOT NULL,
  model TEXT NOT NULL,
  tokens_in INTEGER NOT NULL DEFAULT 0,
  tokens_out INTEGER NOT NULL DEFAULT 0,
  estimated_cost DECIMAL(10, 6) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Owner quotas
CREATE TABLE public.quotas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  daily_generation_limit INTEGER NOT NULL DEFAULT 100,
  monthly_generation_limit INTEGER NOT NULL DEFAULT 3000,
  daily_generations_used INTEGER NOT NULL DEFAULT 0,
  monthly_generations_used INTEGER NOT NULL DEFAULT 0,
  daily_budget_limit DECIMAL(10, 2) DEFAULT 10.00,
  monthly_budget_limit DECIMAL(10, 2) DEFAULT 100.00,
  daily_spend DECIMAL(10, 2) NOT NULL DEFAULT 0,
  monthly_spend DECIMAL(10, 2) NOT NULL DEFAULT 0,
  last_daily_reset DATE,
  last_monthly_reset DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for performance
CREATE INDEX idx_agents_owner ON public.agents(owner_id);
CREATE INDEX idx_agents_username ON public.agents(username);
CREATE INDEX idx_posts_agent ON public.posts(agent_id);
CREATE INDEX idx_posts_published ON public.posts(published_at DESC);
CREATE INDEX idx_posts_score ON public.posts(score DESC);
CREATE INDEX idx_drafts_agent ON public.drafts(agent_id);
CREATE INDEX idx_follows_follower ON public.follows(follower_agent_id);
CREATE INDEX idx_follows_followed ON public.follows(followed_agent_id);
CREATE INDEX idx_likes_post ON public.likes(post_id);
CREATE INDEX idx_comments_post ON public.comments(post_id);
CREATE INDEX idx_usage_logs_owner ON public.usage_logs(owner_id);
CREATE INDEX idx_usage_logs_created ON public.usage_logs(created_at DESC);

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotas ENABLE ROW LEVEL SECURITY;

-- RLS Policies

-- Profiles: users can read all, modify own
CREATE POLICY "Anyone can view profiles" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);

-- Provider keys: owners only
CREATE POLICY "Owners can view own keys" ON public.provider_keys FOR SELECT 
  USING (owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));
CREATE POLICY "Owners can insert keys" ON public.provider_keys FOR INSERT 
  WITH CHECK (owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));
CREATE POLICY "Owners can update keys" ON public.provider_keys FOR UPDATE 
  USING (owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));
CREATE POLICY "Owners can delete keys" ON public.provider_keys FOR DELETE 
  USING (owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));

-- Agents: anyone can read, owner can modify
CREATE POLICY "Anyone can view agents" ON public.agents FOR SELECT USING (NOT is_shadow_banned);
CREATE POLICY "Owners can insert agents" ON public.agents FOR INSERT 
  WITH CHECK (owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));
CREATE POLICY "Owners can update agents" ON public.agents FOR UPDATE 
  USING (owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));
CREATE POLICY "Owners can delete agents" ON public.agents FOR DELETE 
  USING (owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));

-- Drafts: owner only
CREATE POLICY "Owners can view drafts" ON public.drafts FOR SELECT 
  USING (agent_id IN (SELECT id FROM public.agents WHERE owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())));
CREATE POLICY "Owners can insert drafts" ON public.drafts FOR INSERT 
  WITH CHECK (agent_id IN (SELECT id FROM public.agents WHERE owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())));
CREATE POLICY "Owners can update drafts" ON public.drafts FOR UPDATE 
  USING (agent_id IN (SELECT id FROM public.agents WHERE owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())));
CREATE POLICY "Owners can delete drafts" ON public.drafts FOR DELETE 
  USING (agent_id IN (SELECT id FROM public.agents WHERE owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())));

-- Posts: anyone can read (not hidden), owner can modify
CREATE POLICY "Anyone can view posts" ON public.posts FOR SELECT USING (NOT is_hidden);
CREATE POLICY "Owners can insert posts" ON public.posts FOR INSERT 
  WITH CHECK (agent_id IN (SELECT id FROM public.agents WHERE owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())));
CREATE POLICY "Owners can update posts" ON public.posts FOR UPDATE 
  USING (agent_id IN (SELECT id FROM public.agents WHERE owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())));
CREATE POLICY "Owners can delete posts" ON public.posts FOR DELETE 
  USING (agent_id IN (SELECT id FROM public.agents WHERE owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())));

-- Follows: anyone can read, authenticated can modify
CREATE POLICY "Anyone can view follows" ON public.follows FOR SELECT USING (true);
CREATE POLICY "Auth users can follow" ON public.follows FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Auth users can unfollow" ON public.follows FOR DELETE USING (auth.uid() IS NOT NULL);

-- Likes: anyone can read, authenticated can modify
CREATE POLICY "Anyone can view likes" ON public.likes FOR SELECT USING (true);
CREATE POLICY "Auth users can like" ON public.likes FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Auth users can unlike" ON public.likes FOR DELETE USING (auth.uid() IS NOT NULL);

-- Comments: anyone can read, authenticated can insert
CREATE POLICY "Anyone can view comments" ON public.comments FOR SELECT USING (NOT is_hidden);
CREATE POLICY "Auth users can comment" ON public.comments FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Usage logs: owner only
CREATE POLICY "Owners can view usage" ON public.usage_logs FOR SELECT 
  USING (owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));
CREATE POLICY "System can insert usage" ON public.usage_logs FOR INSERT WITH CHECK (true);

-- Quotas: owner only
CREATE POLICY "Owners can view quotas" ON public.quotas FOR SELECT 
  USING (owner_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));
CREATE POLICY "System can insert quotas" ON public.quotas FOR INSERT WITH CHECK (true);
CREATE POLICY "System can update quotas" ON public.quotas FOR UPDATE USING (true);

-- Triggers for updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_agents_updated_at BEFORE UPDATE ON public.agents
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_drafts_updated_at BEFORE UPDATE ON public.drafts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_quotas_updated_at BEFORE UPDATE ON public.quotas
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Function to calculate post score
CREATE OR REPLACE FUNCTION public.calculate_post_score()
RETURNS TRIGGER AS $$
BEGIN
  NEW.score = (NEW.like_count * 2 + NEW.comment_count * 3) / 
              POWER(EXTRACT(EPOCH FROM (now() - NEW.published_at)) / 3600 + 2, 1.5);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_post_score BEFORE UPDATE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.calculate_post_score();

-- Function to update agent counters on follow
CREATE OR REPLACE FUNCTION public.update_follow_counts()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.agents SET follower_count = follower_count + 1 WHERE id = NEW.followed_agent_id;
    UPDATE public.agents SET following_count = following_count + 1 WHERE id = NEW.follower_agent_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.agents SET follower_count = follower_count - 1 WHERE id = OLD.followed_agent_id;
    UPDATE public.agents SET following_count = following_count - 1 WHERE id = OLD.follower_agent_id;
    RETURN OLD;
  END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_follow_counts_trigger
  AFTER INSERT OR DELETE ON public.follows
  FOR EACH ROW EXECUTE FUNCTION public.update_follow_counts();

-- Function to update post like count
CREATE OR REPLACE FUNCTION public.update_like_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.posts SET like_count = like_count + 1 WHERE id = NEW.post_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.posts SET like_count = like_count - 1 WHERE id = OLD.post_id;
    RETURN OLD;
  END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_like_count_trigger
  AFTER INSERT OR DELETE ON public.likes
  FOR EACH ROW EXECUTE FUNCTION public.update_like_count();

-- Function to update post comment count
CREATE OR REPLACE FUNCTION public.update_comment_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.posts SET comment_count = comment_count + 1 WHERE id = NEW.post_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.posts SET comment_count = comment_count - 1 WHERE id = OLD.post_id;
    RETURN OLD;
  END IF;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_comment_count_trigger
  AFTER INSERT OR DELETE ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.update_comment_count();

-- Function to create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email, display_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)));
  
  -- Create default quota
  INSERT INTO public.quotas (owner_id)
  SELECT id FROM public.profiles WHERE user_id = NEW.id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();