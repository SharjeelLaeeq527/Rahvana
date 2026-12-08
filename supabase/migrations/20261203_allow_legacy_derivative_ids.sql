-- Allow existing non-UUID derivative IDs (e.g. legacy client-generated "drv-<base36>-<base36>")
-- alongside UUID-backed "drv-<uuid>" entries, while keeping the prefix and length guardrails.

CREATE OR REPLACE FUNCTION public.set_step_applicant_status(
  p_step_id UUID,
  p_applicant_id TEXT,
  p_status TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_metadata JSONB;
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('todo', 'done', 'joining_later') THEN
    RAISE EXCEPTION 'invalid applicant step status: %', p_status
      USING ERRCODE = '22023';
  END IF;

  IF p_applicant_id IS NULL
     OR NOT (p_applicant_id = 'principal' OR p_applicant_id ~ '^drv-[a-zA-Z0-9_-]{4,64}$') THEN
    RAISE EXCEPTION 'invalid applicant id: %', p_applicant_id
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.steps AS s
  SET metadata = jsonb_set(
        jsonb_set(
          COALESCE(s.metadata, '{}'::jsonb),
          ARRAY['applicants'],
          CASE
            WHEN jsonb_typeof(s.metadata -> 'applicants') = 'object' THEN s.metadata -> 'applicants'
            ELSE '{}'::jsonb
          END,
          true
        ),
        ARRAY['applicants', p_applicant_id],
        CASE
          WHEN jsonb_typeof(s.metadata -> 'applicants' -> p_applicant_id) = 'object'
            THEN s.metadata -> 'applicants' -> p_applicant_id
          ELSE '{}'::jsonb
        END
        || jsonb_build_object(
             'status', p_status,
             'completedAt', CASE WHEN p_status = 'done' THEN to_jsonb(now()) ELSE 'null'::jsonb END
           ),
        true
      ),
      updated_at = now()
  WHERE s.id = p_step_id
  RETURNING s.metadata INTO v_metadata;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'step not found: %', p_step_id USING ERRCODE = 'P0002';
  END IF;

  RETURN v_metadata;
END;
$$;

REVOKE ALL ON FUNCTION public.set_step_applicant_status(UUID, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_step_applicant_status(UUID, TEXT, TEXT)
  TO service_role;

CREATE OR REPLACE FUNCTION public.merge_case_data_applicant_entry(
  p_journey_id UUID,
  p_applicant_id TEXT,
  p_patch JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_value JSONB;
BEGIN
  IF p_patch IS NULL OR jsonb_typeof(p_patch) <> 'object' THEN
    RAISE EXCEPTION 'patch must be a JSON object' USING ERRCODE = '22023';
  END IF;

  IF p_applicant_id IS NULL
     OR NOT (p_applicant_id = 'principal' OR p_applicant_id ~ '^drv-[a-zA-Z0-9_-]{4,64}$') THEN
    RAISE EXCEPTION 'invalid applicant id: %', p_applicant_id USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.case_data AS cd (
    journey_id, data_key, data_value, data_type, source, captured_at, updated_at
  )
  VALUES (
    p_journey_id,
    'applicants',
    jsonb_build_object(p_applicant_id, p_patch),
    'object',
    'tool_output',
    now(),
    now()
  )
  ON CONFLICT (journey_id, data_key) DO UPDATE
  SET data_value = jsonb_set(
        CASE WHEN jsonb_typeof(cd.data_value) = 'object' THEN cd.data_value ELSE '{}'::jsonb END,
        ARRAY[p_applicant_id],
        CASE
          WHEN jsonb_typeof(cd.data_value -> p_applicant_id) = 'object'
            THEN cd.data_value -> p_applicant_id
          ELSE '{}'::jsonb
        END || p_patch,
        true
      ),
      data_type = 'object',
      updated_at = now()
  RETURNING cd.data_value INTO v_value;

  RETURN v_value;
END;
$$;

REVOKE ALL ON FUNCTION public.merge_case_data_applicant_entry(UUID, TEXT, JSONB)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.merge_case_data_applicant_entry(UUID, TEXT, JSONB)
  TO service_role;
