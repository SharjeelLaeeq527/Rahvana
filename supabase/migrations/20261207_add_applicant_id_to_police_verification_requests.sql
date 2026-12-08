-- Add applicant_id column to the police_verification_requests table
ALTER TABLE police_verification_requests
ADD COLUMN IF NOT EXISTS applicant_id TEXT;

-- Add index for faster lookups on applicant_id
CREATE INDEX IF NOT EXISTS idx_police_verification_applicant_id ON police_verification_requests (user_id, journey_slug, applicant_id);

-- Add index for F-4 specific queries
CREATE INDEX IF NOT EXISTS idx_police_verification_f4_applicant ON police_verification_requests (user_id, applicant_id)
WHERE
    journey_slug LIKE 'F-4%'
    OR journey_slug LIKE 'F4';

-- Add comment for documentation
COMMENT ON COLUMN police_verification_requests.applicant_id IS 'Applicant identifier for F-4 journeys (principal or drv-<uuid>). NULL for IR-1/IR-2/IR-5/standalone.';
