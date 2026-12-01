/**
 * Shared types for F-4 per-applicant steps and derivative rosters.
 *
 * Unlike IR-1/IR-2/IR-5 (one beneficiary per I-130), an F-4 sibling petition
 * covers the principal sibling plus their spouse and unmarried children under 21
 * as derivative applicants on the same case.
 */

export type ApplicantScope = "case" | "per_applicant";

export type ApplicantRelation = "Principal" | "Spouse" | "Child";

export type ApplicantStatus = "active" | "joining_later" | "removed";

export interface ApplicantVisibleWhen {
  relation?: ApplicantRelation[];
  minAge?: number;
  maxAge?: number;
  status?: Array<"active" | "joining_later">;
}

export interface JourneyApplicant {
  /** "principal" for the main sibling, or "drv-<uuid>" for derivatives */
  id: string;
  relation: ApplicantRelation;
  fullName: string;
  /** ISO YYYY-MM-DD */
  dateOfBirth?: string;
  /** Applicant id of whoever fills in forms for a minor child */
  formsFilledBy?: string;
  status: ApplicantStatus;
  maritalStatus?: string;
  notes?: string;
}

export type ApplicantStepStatusValue = "todo" | "done" | "joining_later";

export interface ApplicantStepProgressEntry {
  status: ApplicantStepStatusValue;
  completedAt?: string;
}

export type StepApplicantMetadataMap = Record<string, ApplicantStepProgressEntry>;
