import type {
  ApplicantScope,
  ApplicantStepState,
  ApplicantVisibleWhen,
} from "@/types/applicant";

type StepLike = {
  applicant_scope?: ApplicantScope | string | null;
  applicant_visible_when?: ApplicantVisibleWhen | null;
  metadata?: Record<string, unknown> | null;
} | null | undefined;

export interface StepApplicantRules {
  scope: ApplicantScope;
  applicantVisibleWhen: ApplicantVisibleWhen | undefined;
}

export function getStepApplicantRules(step: StepLike): StepApplicantRules {
  const meta = (step?.metadata ?? {}) as Record<string, unknown>;
  const rawScope = step?.applicant_scope ?? meta.applicant_scope;
  const scope: ApplicantScope = rawScope === "per_applicant" ? "per_applicant" : "case";
  const applicantVisibleWhen =
    (step?.applicant_visible_when ??
      (meta.applicant_visible_when as ApplicantVisibleWhen | undefined)) ||
    undefined;
  return { scope, applicantVisibleWhen };
}

export function isPerApplicantStep(step: StepLike): boolean {
  return getStepApplicantRules(step).scope === "per_applicant";
}

/** Per-person state stored on the parent step row (absent map -> {}). */
export function getStepApplicantStates(
  step: { metadata?: Record<string, unknown> | null } | null | undefined
): Record<string, ApplicantStepState> {
  const map = (step?.metadata as { applicants?: unknown } | null | undefined)?.applicants;
  return map && typeof map === "object" && !Array.isArray(map)
    ? (map as Record<string, ApplicantStepState>)
    : {};
}
