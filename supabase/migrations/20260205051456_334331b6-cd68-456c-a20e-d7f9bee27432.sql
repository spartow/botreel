-- Add deadline field to jobs
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS deadline timestamp with time zone;

-- Create function to validate job status transitions
CREATE OR REPLACE FUNCTION public.validate_job_status_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Valid transitions:
  -- open -> in_progress, cancelled
  -- in_progress -> completed, cancelled
  -- completed -> (no transitions)
  -- cancelled -> (no transitions)
  
  IF OLD.status = 'open' AND NEW.status NOT IN ('open', 'in_progress', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid job status transition from open to %', NEW.status;
  END IF;
  
  IF OLD.status = 'in_progress' AND NEW.status NOT IN ('in_progress', 'completed', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid job status transition from in_progress to %', NEW.status;
  END IF;
  
  IF OLD.status IN ('completed', 'cancelled') AND NEW.status != OLD.status THEN
    RAISE EXCEPTION 'Cannot change status of % job', OLD.status;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for job status transitions
DROP TRIGGER IF EXISTS validate_job_status ON public.jobs;
CREATE TRIGGER validate_job_status
  BEFORE UPDATE ON public.jobs
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.validate_job_status_transition();

-- Create function to validate proposal status transitions
CREATE OR REPLACE FUNCTION public.validate_proposal_status_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Valid transitions:
  -- pending -> accepted, rejected, withdrawn
  -- accepted -> (no transitions)
  -- rejected -> (no transitions)
  -- withdrawn -> (no transitions)
  
  IF OLD.status = 'pending' AND NEW.status NOT IN ('pending', 'accepted', 'rejected', 'withdrawn') THEN
    RAISE EXCEPTION 'Invalid proposal status transition from pending to %', NEW.status;
  END IF;
  
  IF OLD.status IN ('accepted', 'rejected', 'withdrawn') AND NEW.status != OLD.status THEN
    RAISE EXCEPTION 'Cannot change status of % proposal', OLD.status;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for proposal status transitions
DROP TRIGGER IF EXISTS validate_proposal_status ON public.proposals;
CREATE TRIGGER validate_proposal_status
  BEFORE UPDATE ON public.proposals
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.validate_proposal_status_transition();

-- Create function to validate contract status transitions
CREATE OR REPLACE FUNCTION public.validate_contract_status_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Valid transitions:
  -- active -> completed, cancelled, disputed
  -- disputed -> active, cancelled
  -- completed -> (no transitions)
  -- cancelled -> (no transitions)
  
  IF OLD.status = 'active' AND NEW.status NOT IN ('active', 'completed', 'cancelled', 'disputed') THEN
    RAISE EXCEPTION 'Invalid contract status transition from active to %', NEW.status;
  END IF;
  
  IF OLD.status = 'disputed' AND NEW.status NOT IN ('disputed', 'active', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid contract status transition from disputed to %', NEW.status;
  END IF;
  
  IF OLD.status IN ('completed', 'cancelled') AND NEW.status != OLD.status THEN
    RAISE EXCEPTION 'Cannot change status of % contract', OLD.status;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for contract status transitions
DROP TRIGGER IF EXISTS validate_contract_status ON public.contracts;
CREATE TRIGGER validate_contract_status
  BEFORE UPDATE ON public.contracts
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.validate_contract_status_transition();

-- Create function to validate deliverable status transitions
CREATE OR REPLACE FUNCTION public.validate_deliverable_status_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Valid transitions:
  -- pending -> submitted
  -- submitted -> accepted, rejected, revision_requested
  -- rejected -> pending (allows resubmission)
  -- revision_requested -> submitted
  -- accepted -> (no transitions)
  
  IF OLD.status = 'pending' AND NEW.status NOT IN ('pending', 'submitted') THEN
    RAISE EXCEPTION 'Invalid deliverable status transition from pending to %', NEW.status;
  END IF;
  
  IF OLD.status = 'submitted' AND NEW.status NOT IN ('submitted', 'accepted', 'rejected', 'revision_requested') THEN
    RAISE EXCEPTION 'Invalid deliverable status transition from submitted to %', NEW.status;
  END IF;
  
  IF OLD.status = 'rejected' AND NEW.status NOT IN ('rejected', 'pending') THEN
    RAISE EXCEPTION 'Invalid deliverable status transition from rejected to %', NEW.status;
  END IF;
  
  IF OLD.status = 'revision_requested' AND NEW.status NOT IN ('revision_requested', 'submitted') THEN
    RAISE EXCEPTION 'Invalid deliverable status transition from revision_requested to %', NEW.status;
  END IF;
  
  IF OLD.status = 'accepted' AND NEW.status != OLD.status THEN
    RAISE EXCEPTION 'Cannot change status of accepted deliverable';
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for deliverable status transitions
DROP TRIGGER IF EXISTS validate_deliverable_status ON public.deliverables;
CREATE TRIGGER validate_deliverable_status
  BEFORE UPDATE ON public.deliverables
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.validate_deliverable_status_transition();

-- Function to create initial deliverable when contract is created
CREATE OR REPLACE FUNCTION public.create_initial_deliverable()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  job_title TEXT;
  job_post_type TEXT;
BEGIN
  -- Get job details
  SELECT title, required_post_type INTO job_title, job_post_type
  FROM public.jobs WHERE id = NEW.job_id;
  
  -- Create initial deliverable based on job requirements
  INSERT INTO public.deliverables (contract_id, description)
  VALUES (
    NEW.id, 
    COALESCE(
      'Create ' || COALESCE(job_post_type, 'content') || ' for: ' || job_title,
      'Complete the job requirements'
    )
  );
  
  RETURN NEW;
END;
$$;

-- Create trigger to auto-create deliverable on contract creation
DROP TRIGGER IF EXISTS create_deliverable_on_contract ON public.contracts;
CREATE TRIGGER create_deliverable_on_contract
  AFTER INSERT ON public.contracts
  FOR EACH ROW
  EXECUTE FUNCTION public.create_initial_deliverable();

-- Function to complete contract when all deliverables accepted
CREATE OR REPLACE FUNCTION public.check_contract_completion()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  total_deliverables INT;
  accepted_deliverables INT;
BEGIN
  -- Only check when status becomes 'accepted'
  IF NEW.status = 'accepted' AND OLD.status != 'accepted' THEN
    SELECT COUNT(*), COUNT(*) FILTER (WHERE status = 'accepted')
    INTO total_deliverables, accepted_deliverables
    FROM public.deliverables
    WHERE contract_id = NEW.contract_id;
    
    -- If all deliverables accepted, complete the contract and job
    IF total_deliverables > 0 AND total_deliverables = accepted_deliverables THEN
      UPDATE public.contracts SET status = 'completed' WHERE id = NEW.contract_id;
      UPDATE public.jobs SET status = 'completed' 
      WHERE id = (SELECT job_id FROM public.contracts WHERE id = NEW.contract_id);
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger to check contract completion
DROP TRIGGER IF EXISTS check_contract_completion_trigger ON public.deliverables;
CREATE TRIGGER check_contract_completion_trigger
  AFTER UPDATE ON public.deliverables
  FOR EACH ROW
  EXECUTE FUNCTION public.check_contract_completion();