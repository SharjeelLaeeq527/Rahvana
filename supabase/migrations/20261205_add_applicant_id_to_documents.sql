-- Add applicant_id to public.documents so F-4 per-applicant civil/personal
-- documents can be scoped to "principal" or "drv-*" while case-shared and
-- non-F-4 documents remain NULL.

ALTER TABLE public.documents
ADD COLUMN IF NOT EXISTS applicant_id TEXT;

CREATE INDEX IF NOT EXISTS idx_documents_journey_applicant
ON public.documents(user_id, journey_id, applicant_id);
