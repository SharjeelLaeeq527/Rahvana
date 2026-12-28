-- F-1 dependents
-- Creates dependent records, their indexes, timestamp/synchronization functions,
-- triggers, and owner-only RLS policies.

CREATE TABLE IF NOT EXISTS public.f1_dependents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id UUID NOT NULL
    REFERENCES public.journeys(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  relationship TEXT NOT NULL CHECK (relationship IN ('spouse', 'child')),
  date_of_birth DATE,
  i20_sevis_id TEXT,
  i20_school_name TEXT,
  i20_school_code TEXT,
  i20_issue_date DATE,
  i20_program_start_date DATE,
  i20_program_end_date DATE,
  ds160_application_id TEXT,
  visa_outcome TEXT CHECK (
    visa_outcome IS NULL OR visa_outcome IN (
      'pending', 'approved', 'refused', 'administrative_processing', 'withdrawn'
    )
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT f1_dependent_program_dates_ordered CHECK (
    i20_program_start_date IS NULL OR i20_program_end_date IS NULL
    OR i20_program_end_date >= i20_program_start_date
  ),
  CONSTRAINT f1_dependent_id_journey_unique UNIQUE (id, journey_id)
);

CREATE INDEX IF NOT EXISTS idx_f1_dependents_journey_id
  ON public.f1_dependents(journey_id);

-- Uses the shared function created in 20261221_01_f1_journey_details.sql.
DROP TRIGGER IF EXISTS trg_f1_dependents_updated_at
  ON public.f1_dependents;
CREATE TRIGGER trg_f1_dependents_updated_at
  BEFORE UPDATE ON public.f1_dependents
  FOR EACH ROW EXECUTE FUNCTION public.update_f1_journey_data_updated_at();

-- Keep the principal journey's has_dependents flag synchronized with its dependent records. The API should not accept has_dependents from request bodies.
CREATE OR REPLACE FUNCTION public.sync_f1_has_dependents()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_journey_id UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_journey_id := OLD.journey_id;
  ELSE
    v_journey_id := NEW.journey_id;
  END IF;

  UPDATE public.f1_journey_details d
  SET has_dependents = EXISTS (
    SELECT 1
    FROM public.f1_dependents fd
    WHERE fd.journey_id = v_journey_id
  )
  WHERE d.journey_id = v_journey_id;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_f1_has_dependents()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_sync_f1_has_dependents
  ON public.f1_dependents;
CREATE TRIGGER trg_sync_f1_has_dependents
  AFTER INSERT OR DELETE ON public.f1_dependents
  FOR EACH ROW EXECUTE FUNCTION public.sync_f1_has_dependents();

ALTER TABLE public.f1_dependents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS f1_dependents_select_own ON public.f1_dependents;
CREATE POLICY f1_dependents_select_own ON public.f1_dependents
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.journeys j
    WHERE j.id = f1_dependents.journey_id
      AND j.user_id = auth.uid()
      AND regexp_replace(
  lower(split_part(split_part(j.journey_type, '_', 1), ':', 1)),
  '[^a-z0-9]', '', 'g'
) IN ('f1', 'f1studentvisa', 'f1student', 'f1journey')
  ));

DROP POLICY IF EXISTS f1_dependents_insert_own ON public.f1_dependents;
CREATE POLICY f1_dependents_insert_own ON public.f1_dependents
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.journeys j
    WHERE j.id = f1_dependents.journey_id
      AND j.user_id = auth.uid()
      AND regexp_replace(
  lower(split_part(split_part(j.journey_type, '_', 1), ':', 1)),
  '[^a-z0-9]', '', 'g'
) IN ('f1', 'f1studentvisa', 'f1student', 'f1journey')
  ));

DROP POLICY IF EXISTS f1_dependents_update_own ON public.f1_dependents;
CREATE POLICY f1_dependents_update_own ON public.f1_dependents
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.journeys j
    WHERE j.id = f1_dependents.journey_id
      AND j.user_id = auth.uid()
      AND regexp_replace(
  lower(split_part(split_part(j.journey_type, '_', 1), ':', 1)),
  '[^a-z0-9]', '', 'g'
) IN ('f1', 'f1studentvisa', 'f1student', 'f1journey')
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.journeys j
    WHERE j.id = f1_dependents.journey_id
      AND j.user_id = auth.uid()
      AND regexp_replace(
  lower(split_part(split_part(j.journey_type, '_', 1), ':', 1)),
  '[^a-z0-9]', '', 'g'
) IN ('f1', 'f1studentvisa', 'f1student', 'f1journey')
  ));

DROP POLICY IF EXISTS f1_dependents_delete_own ON public.f1_dependents;
CREATE POLICY f1_dependents_delete_own ON public.f1_dependents
  FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.journeys j
    WHERE j.id = f1_dependents.journey_id
      AND j.user_id = auth.uid()
      AND regexp_replace(
  lower(split_part(split_part(j.journey_type, '_', 1), ':', 1)),
  '[^a-z0-9]', '', 'g'
) IN ('f1', 'f1studentvisa', 'f1student', 'f1journey')
  ));

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.f1_dependents
  TO authenticated;
REVOKE ALL
  ON public.f1_dependents
  FROM anon;
