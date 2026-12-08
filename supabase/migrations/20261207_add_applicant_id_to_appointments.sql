-- Add applicant_id column to the appointments table
ALTER TABLE appointments
ADD COLUMN IF NOT EXISTS applicant_id TEXT;

-- Add index for faster lookups on applicant_id
CREATE INDEX IF NOT EXISTS idx_appointments_applicant_id ON appointments (user_id, journey_slug, applicant_id);

-- Add index for F-4 specific queries
CREATE INDEX IF NOT EXISTS idx_appointments_f4_applicant ON appointments (user_id, applicant_id)
WHERE
    journey_slug LIKE 'F-4%'
    OR journey_slug LIKE 'F4';

-- Add comment for documentation
COMMENT ON COLUMN appointments.applicant_id IS 'Applicant identifier for F-4 journeys (principal or drv-<uuid>). NULL for IR-1/IR-2/IR-5/standalone.';
