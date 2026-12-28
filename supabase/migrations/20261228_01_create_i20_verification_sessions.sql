-- I-20 document verification: verification session state
--
-- Stores standalone and journey-linked review progress. Sensitive document fields should remain in JSONB state only for reviewed structure, never as raw OCR text or document storage URLs.

CREATE TABLE IF NOT EXISTS i20_verification_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  journey_id UUID REFERENCES journeys(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'completed')),
  current_step INTEGER NOT NULL DEFAULT 1
    CHECK (current_step BETWEEN 1 AND 5),
  state JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE i20_verification_sessions IS
  'Saved I-20 document verification workflow sessions. Standalone sessions use a null journey_id.';
COMMENT ON COLUMN i20_verification_sessions.state IS
  'Current reviewed I-20, passport, admission-letter, and financial state.';
COMMENT ON COLUMN i20_verification_sessions.journey_id IS
  'Optional F-1 journey association; standalone reviews leave this null.';

CREATE INDEX IF NOT EXISTS idx_i20_verification_sessions_user
  ON i20_verification_sessions(user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_i20_verification_sessions_journey
  ON i20_verification_sessions(journey_id)
  WHERE journey_id IS NOT NULL;

CREATE OR REPLACE FUNCTION set_i20_verification_session_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_i20_verification_sessions_updated_at
  BEFORE UPDATE ON i20_verification_sessions
  FOR EACH ROW
  EXECUTE FUNCTION set_i20_verification_session_updated_at();

ALTER TABLE i20_verification_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "i20_sessions_select_own"
  ON i20_verification_sessions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "i20_sessions_insert_own"
  ON i20_verification_sessions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "i20_sessions_update_own"
  ON i20_verification_sessions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "i20_sessions_delete_own"
  ON i20_verification_sessions
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
