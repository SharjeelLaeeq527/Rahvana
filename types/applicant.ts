export type ApplicantScope = "case" | "per_applicant";
export type ApplicantRelation = "Principal" | "Spouse" | "Child";
export type JourneyApplicantStatus = "active" | "joining_later" | "removed";
export type ApplicantStepStatus = "todo" | "done" | "joining_later";

export interface ApplicantVisibleWhen {
  relation?: ApplicantRelation[];
  minAge?: number;
  status?: Array<"active" | "joining_later">;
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
  formsFilledBy?: string;
  status: JourneyApplicantStatus;
  statusReason?: string;
}
