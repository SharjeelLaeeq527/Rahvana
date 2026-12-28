-- I-20 document verification: extraction and field-review versions
--
-- Each uploaded document attempt creates a new version. Original extraction and reviewed/corrected fields remain separate so OCR provenance is never lost.

CREATE TABLE IF NOT EXISTS i20_verification_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL
    REFERENCES i20_verification_sessions(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL
    CHECK (document_type IN ('i20', 'passport', 'admission_letter')),
  version INTEGER NOT NULL DEFAULT 1,
  storage_path TEXT,
  original_extraction JSONB NOT NULL DEFAULT '{}'::jsonb,
  reviewed_fields JSONB NOT NULL DEFAULT '{}'::jsonb,
  processing_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(session_id, document_type, version)
);

COMMENT ON TABLE i20_verification_documents IS
  'Versioned I-20, passport, and admission-letter extraction data for one verification session.';
COMMENT ON COLUMN i20_verification_documents.original_extraction IS
  'Immutable result returned by the extraction provider for this document version.';
COMMENT ON COLUMN i20_verification_documents.reviewed_fields IS
  'Latest user-confirmed or user-corrected field values used by the comparison engine.';
COMMENT ON COLUMN i20_verification_documents.storage_path IS
  'Optional private storage reference. Raw document URLs must not be exposed to clients.';

CREATE INDEX IF NOT EXISTS idx_i20_verification_documents_session
  ON i20_verification_documents(session_id, document_type, version DESC);

CREATE OR REPLACE FUNCTION set_i20_verification_document_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_i20_verification_documents_updated_at
  BEFORE UPDATE ON i20_verification_documents
  FOR EACH ROW
  EXECUTE FUNCTION set_i20_verification_document_updated_at();

CREATE OR REPLACE FUNCTION set_i20_verification_document_version()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(NEW.session_id::text));
  SELECT COALESCE(MAX(d.version), 0) + 1
  INTO NEW.version
  FROM i20_verification_documents d
  WHERE d.session_id = NEW.session_id
    AND d.document_type = NEW.document_type;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_i20_verification_document_version
  BEFORE INSERT ON i20_verification_documents
  FOR EACH ROW
  EXECUTE FUNCTION set_i20_verification_document_version();

ALTER TABLE i20_verification_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "i20_documents_select_own"
  ON i20_verification_documents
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

CREATE POLICY "i20_documents_insert_own"
  ON i20_verification_documents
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

CREATE POLICY "i20_documents_update_own"
  ON i20_verification_documents
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM i20_verification_sessions s
      WHERE s.id = session_id
        AND s.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM i20_verification_sessions s
      WHERE s.id = session_id
        AND s.user_id = auth.uid()
    )
  );

CREATE POLICY "i20_documents_delete_own"
  ON i20_verification_documents
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM i20_verification_sessions s
      WHERE s.id = session_id
        AND s.user_id = auth.uid()
    )
  );
