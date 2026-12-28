export type F1VisaOutcome =
  | "pending"
  | "approved"
  | "refused"
  | "administrative_processing"
  | "withdrawn";

export type F1DependentRelationship = "spouse" | "child";
export type F1AppointmentType = "interview" | "biometrics" | "other";
export type F1AppointmentStatus = "scheduled" | "completed" | "cancelled" | "rescheduled";

export interface F1JourneyDetails {
  journey_id: string;
  sevis_id: string | null;
  school_name: string | null;
  school_code: string | null;
  program_start_date: string | null;
  program_end_date: string | null;
  level_of_study: string | null;
  funding_source: string | null;
  has_dependents: boolean;
  ds160_application_id: string | null;
  interview_post: string | null;
  interview_date: string | null;
  visa_outcome: F1VisaOutcome | null;
  created_at: string;
  updated_at: string;
}

export interface F1Dependent {
  id: string;
  journey_id: string;
  full_name: string;
  relationship: F1DependentRelationship;
  date_of_birth: string | null;
  i20_sevis_id: string | null;
  i20_school_name: string | null;
  i20_school_code: string | null;
  i20_issue_date: string | null;
  i20_program_start_date: string | null;
  i20_program_end_date: string | null;
  ds160_application_id: string | null;
  visa_outcome: F1VisaOutcome | null;
  created_at: string;
  updated_at: string;
}

export interface F1DependentAppointment {
  id: string;
  journey_id: string;
  dependent_id: string;
  appointment_type: F1AppointmentType;
  appointment_post: string | null;
  appointment_at: string | null;
  status: F1AppointmentStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}
