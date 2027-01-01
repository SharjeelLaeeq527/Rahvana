-- I-20 document verification: immutable report history
--
-- Reports are append-only. A new report from an updated document or corrected field values creates a new version instead of replacing earlier reports.

CREATE TABLE IF NOT EXISTS i20_verification_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL
    REFERENCES i20_verification_sessions(id) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1,
  report JSONB NOT NULL,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(session_id, version)
);

COMMENT ON TABLE i20_verification_reports IS
  'Append-only I-20 verification report history, preserved by session and version.';
COMMENT ON COLUMN i20_verification_reports.report IS
  'Server-generated comparison outcome, discrepancies, missing fields, and recommendations.';

CREATE INDEX IF NOT EXISTS idx_i20_verification_reports_session
  ON i20_verification_reports(session_id, generated_at DESC);

CREATE OR REPLACE FUNCTION set_i20_verification_report_version()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(NEW.session_id::text));
  SELECT COALESCE(MAX(r.version), 0) + 1
  INTO NEW.version
  FROM i20_verification_reports r
  WHERE r.session_id = NEW.session_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_i20_verification_report_version
  BEFORE INSERT ON i20_verification_reports
  FOR EACH ROW
  EXECUTE FUNCTION set_i20_verification_report_version();

ALTER TABLE i20_verification_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "i20_reports_select_own"
  ON i20_verification_reports
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM i20_verification_sessions s
      WHERE s.id = session_id
        AND s.user_id = auth.uid()
    )
  );

CREATE POLICY "i20_reports_insert_own"
  ON i20_verification_reports
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM i20_verification_sessions s
      WHERE s.id = session_id
        AND s.user_id = auth.uid()
    )
  );
