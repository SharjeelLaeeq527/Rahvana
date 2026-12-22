-- F-1 principal journey details
-- Creates the principal applicant's F-1-specific details table,
-- shared updated_at trigger function, table trigger, and owner-only RLS policies.

CREATE TABLE IF NOT EXISTS public.f1_journey_details (
  journey_id UUID PRIMARY KEY
    REFERENCES public.journeys(id) ON DELETE CASCADE,
  sevis_id TEXT,
  school_name TEXT,
  school_code TEXT,
  program_start_date DATE,
  program_end_date DATE,
  level_of_study TEXT,
  funding_source TEXT,
  has_dependents BOOLEAN NOT NULL DEFAULT FALSE,
  ds160_application_id TEXT,
  interview_post TEXT,
  interview_date DATE,
  visa_outcome TEXT CHECK (
    visa_outcome IS NULL OR visa_outcome IN (
      'pending', 'approved', 'refused', 'administrative_processing', 'withdrawn'
    )
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT f1_program_dates_ordered CHECK (
    program_start_date IS NULL OR program_end_date IS NULL
    OR program_end_date >= program_start_date
  )
);

-- Shared by all three F-1 tables.
CREATE OR REPLACE FUNCTION public.update_f1_journey_data_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_f1_journey_details_updated_at
  ON public.f1_journey_details;
CREATE TRIGGER trg_f1_journey_details_updated_at
  BEFORE UPDATE ON public.f1_journey_details
  FOR EACH ROW EXECUTE FUNCTION public.update_f1_journey_data_updated_at();

ALTER TABLE public.f1_journey_details ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS f1_details_select_own ON public.f1_journey_details;
CREATE POLICY f1_details_select_own ON public.f1_journey_details
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.journeys j
    WHERE j.id = f1_journey_details.journey_id
      AND j.user_id = auth.uid()
      AND regexp_replace(
  lower(split_part(split_part(j.journey_type, '_', 1), ':', 1)),
  '[^a-z0-9]', '', 'g'
) IN ('f1', 'f1studentvisa', 'f1student', 'f1journey')
  ));

DROP POLICY IF EXISTS f1_details_insert_own ON public.f1_journey_details;
CREATE POLICY f1_details_insert_own ON public.f1_journey_details
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.journeys j
    WHERE j.id = f1_journey_details.journey_id
      AND j.user_id = auth.uid()
      AND regexp_replace(
  lower(split_part(split_part(j.journey_type, '_', 1), ':', 1)),
  '[^a-z0-9]', '', 'g'
) IN ('f1', 'f1studentvisa', 'f1student', 'f1journey')
  ));

DROP POLICY IF EXISTS f1_details_update_own ON public.f1_journey_details;
CREATE POLICY f1_details_update_own ON public.f1_journey_details
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.journeys j
    WHERE j.id = f1_journey_details.journey_id
      AND j.user_id = auth.uid()
      AND regexp_replace(
  lower(split_part(split_part(j.journey_type, '_', 1), ':', 1)),
  '[^a-z0-9]', '', 'g'
) IN ('f1', 'f1studentvisa', 'f1student', 'f1journey')
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.journeys j
    WHERE j.id = f1_journey_details.journey_id
      AND j.user_id = auth.uid()
      AND regexp_replace(
  lower(split_part(split_part(j.journey_type, '_', 1), ':', 1)),
  '[^a-z0-9]', '', 'g'
) IN ('f1', 'f1studentvisa', 'f1student', 'f1journey')
  ));

DROP POLICY IF EXISTS f1_details_delete_own ON public.f1_journey_details;
CREATE POLICY f1_details_delete_own ON public.f1_journey_details
  FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.journeys j
    WHERE j.id = f1_journey_details.journey_id
      AND j.user_id = auth.uid()
      AND regexp_replace(
  lower(split_part(split_part(j.journey_type, '_', 1), ':', 1)),
  '[^a-z0-9]', '', 'g'
) IN ('f1', 'f1studentvisa', 'f1student', 'f1journey')
  ));

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.f1_journey_details
  TO authenticated;
REVOKE ALL
  ON public.f1_journey_details
  FROM anon;
