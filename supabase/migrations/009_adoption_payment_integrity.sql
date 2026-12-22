-- ============================================================
-- A project counts as adopted only once the adoption is paid for (or free),
-- and only the server can create or change adoptions and payments.
-- ============================================================

-- 1. Block direct writes.
--    Every write goes through the API with the service role. Before this, a
--    signed-in user could set their own adoption to 'active' without paying,
--    or insert one that was already 'active'.
DROP POLICY IF EXISTS "Authenticated users can adopt" ON public.adoptions;
DROP POLICY IF EXISTS "Participants update adoption" ON public.adoptions;
DROP POLICY IF EXISTS "Creator updates adoption" ON public.adoptions;
DROP POLICY IF EXISTS "Adopter marks resurrection" ON public.adoptions;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.adoptions FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.payments  FROM anon, authenticated;

-- 2. Take a project off the market when an adoption becomes active, not when
--    checkout starts. Raising here undoes the adoption write, so if two buyers
--    pay at once exactly one gets the project.
CREATE OR REPLACE FUNCTION public.mark_project_adopted()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.status IS NULL OR NEW.status NOT IN ('active', 'resurrected') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status IN ('active', 'resurrected') THEN
    RETURN NEW;
  END IF;

  UPDATE public.projects
  SET is_adopted = TRUE, adopted_by_id = NEW.adopter_id, adopted_at = NOW()
  WHERE id = NEW.project_id AND is_adopted IS NOT TRUE;

  -- The second check covers a project whose is_adopted flag was reset by hand
  IF NOT FOUND OR EXISTS (
    SELECT 1 FROM public.adoptions
    WHERE project_id = NEW.project_id
      AND id <> NEW.id
      AND status IN ('active', 'resurrected')
  ) THEN
    RAISE EXCEPTION 'project already adopted' USING ERRCODE = 'unique_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_mark_adopted ON public.adoptions;
CREATE TRIGGER trigger_mark_adopted
  AFTER INSERT OR UPDATE OF status ON public.adoptions
  FOR EACH ROW
  EXECUTE FUNCTION public.mark_project_adopted();

-- 3. Put back on the market any project held only by unpaid checkouts.
UPDATE public.projects p
SET is_adopted = FALSE, adopted_by_id = NULL, adopted_at = NULL
WHERE p.is_adopted
  AND EXISTS (
    SELECT 1 FROM public.adoptions a
    WHERE a.project_id = p.id AND a.status IN ('pending_payment', 'cancelled')
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.adoptions a
    WHERE a.project_id = p.id AND COALESCE(a.status, '') NOT IN ('pending_payment', 'cancelled')
  );
