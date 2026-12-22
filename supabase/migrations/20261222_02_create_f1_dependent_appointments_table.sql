-- F-1 dependent appointments
-- Creates dependent appointment records, their index, timestamp trigger, and owner-only RLS policies.

CREATE TABLE IF NOT EXISTS public.f1_dependent_appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id UUID NOT NULL
    REFERENCES public.journeys(id) ON DELETE CASCADE,
  dependent_id UUID NOT NULL,
  appointment_type TEXT NOT NULL DEFAULT 'interview'
    CHECK (appointment_type IN ('interview', 'biometrics', 'other')),
  appointment_post TEXT,
  appointment_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'completed', 'cancelled', 'rescheduled')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT f1_dependent_appointment_owner_fk
    FOREIGN KEY (dependent_id, journey_id)
    REFERENCES public.f1_dependents(id, journey_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_f1_dependent_appointments_journey
  ON public.f1_dependent_appointments(journey_id, dependent_id, appointment_at);

-- Uses the shared function created in 20261221_01_f1_journey_details.sql.
DROP TRIGGER IF EXISTS trg_f1_dependent_appointments_updated_at
  ON public.f1_dependent_appointments;
CREATE TRIGGER trg_f1_dependent_appointments_updated_at
  BEFORE UPDATE ON public.f1_dependent_appointments
  FOR EACH ROW EXECUTE FUNCTION public.update_f1_journey_data_updated_at();

ALTER TABLE public.f1_dependent_appointments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS f1_dependent_appointments_select_own
  ON public.f1_dependent_appointments;
CREATE POLICY f1_dependent_appointments_select_own
  ON public.f1_dependent_appointments FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1
    FROM public.f1_dependents d
    JOIN public.journeys j ON j.id = d.journey_id
    WHERE d.id = f1_dependent_appointments.dependent_id
      AND d.journey_id = f1_dependent_appointments.journey_id
      AND j.user_id = auth.uid()
      AND regexp_replace(
  lower(split_part(split_part(j.journey_type, '_', 1), ':', 1)),
  '[^a-z0-9]', '', 'g'
) IN ('f1', 'f1studentvisa', 'f1student', 'f1journey')
  ));

DROP POLICY IF EXISTS f1_dependent_appointments_insert_own
  ON public.f1_dependent_appointments;
CREATE POLICY f1_dependent_appointments_insert_own
  ON public.f1_dependent_appointments FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1
    FROM public.f1_dependents d
    JOIN public.journeys j ON j.id = d.journey_id
    WHERE d.id = f1_dependent_appointments.dependent_id
      AND d.journey_id = f1_dependent_appointments.journey_id
      AND j.user_id = auth.uid()
      AND regexp_replace(
  lower(split_part(split_part(j.journey_type, '_', 1), ':', 1)),
  '[^a-z0-9]', '', 'g'
) IN ('f1', 'f1studentvisa', 'f1student', 'f1journey')
  ));

DROP POLICY IF EXISTS f1_dependent_appointments_update_own
  ON public.f1_dependent_appointments;
CREATE POLICY f1_dependent_appointments_update_own
  ON public.f1_dependent_appointments FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1
    FROM public.f1_dependents d
    JOIN public.journeys j ON j.id = d.journey_id
    WHERE d.id = f1_dependent_appointments.dependent_id
      AND d.journey_id = f1_dependent_appointments.journey_id
      AND j.user_id = auth.uid()
      AND regexp_replace(
  lower(split_part(split_part(j.journey_type, '_', 1), ':', 1)),
  '[^a-z0-9]', '', 'g'
) IN ('f1', 'f1studentvisa', 'f1student', 'f1journey')
  ))
  WITH CHECK (EXISTS (
    SELECT 1
    FROM public.f1_dependents d
    JOIN public.journeys j ON j.id = d.journey_id
    WHERE d.id = f1_dependent_appointments.dependent_id
      AND d.journey_id = f1_dependent_appointments.journey_id
      AND j.user_id = auth.uid()
      AND regexp_replace(
  lower(split_part(split_part(j.journey_type, '_', 1), ':', 1)),
  '[^a-z0-9]', '', 'g'
) IN ('f1', 'f1studentvisa', 'f1student', 'f1journey')
  ));

DROP POLICY IF EXISTS f1_dependent_appointments_delete_own
  ON public.f1_dependent_appointments;
CREATE POLICY f1_dependent_appointments_delete_own
  ON public.f1_dependent_appointments FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1
    FROM public.f1_dependents d
    JOIN public.journeys j ON j.id = d.journey_id
    WHERE d.id = f1_dependent_appointments.dependent_id
      AND d.journey_id = f1_dependent_appointments.journey_id
      AND j.user_id = auth.uid()
      AND regexp_replace(
  lower(split_part(split_part(j.journey_type, '_', 1), ':', 1)),
  '[^a-z0-9]', '', 'g'
) IN ('f1', 'f1studentvisa', 'f1student', 'f1journey')
  ));

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.f1_dependent_appointments
  TO authenticated;
REVOKE ALL
  ON public.f1_dependent_appointments
  FROM anon;
