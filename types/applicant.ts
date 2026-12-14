export type ApplicantScope = "case" | "per_applicant";
export type ApplicantRelation = "Principal" | "Spouse" | "Child";
export type JourneyApplicantStatus = "active" | "joining_later" | "removed";
export type ApplicantStepStatus = "todo" | "done" | "joining_later";

export interface ApplicantVisibleWhen {
  relation?: ApplicantRelation[];
  minAge?: number;
  /**
   * With minAge: an applicant with `hasArrestRecord` matches at any age. Police
   * certificates are required from age 16, or at any age after an arrest.
   */
  anyAgeIfArrested?: boolean;
  status?: Array<"active" | "joining_later">;
  /**
   * Per-person case facts the applicant must match, e.g. { interviewOutcome: ["approved"] }.
   * Never written in the JSON: getStepApplicantRules derives it from the applicant-scoped
   * keys of the step's own visible_when. Checked only when the applicant carries `facts`.
   */
  facts?: Record<string, unknown[]>;
}

export interface ApplicantStepState {
  status: ApplicantStepStatus;
  completedAt?: string | null;
}

export interface JourneyApplicant {
  removed: boolean;
  id: string;
  relation: ApplicantRelation;
  fullName: string;
  dateOfBirth?: string;
  isMarried?: boolean;
  /** Ever arrested (any country, any age). Makes a police certificate due under 16 too. */
  hasArrestRecord?: boolean;
  formsFilledBy?: string;
  status: JourneyApplicantStatus;
  statusReason?: string;
  /**
   * Transient, never saved: this person's applicant-scoped case facts (interview outcome,
   * 221(g) subtype), attached by attachApplicantFacts for per-person visibility rules.
   */
  facts?: Record<string, unknown>;
}
