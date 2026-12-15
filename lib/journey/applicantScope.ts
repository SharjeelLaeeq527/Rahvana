import type { ApplicantScope, ApplicantStepState, ApplicantVisibleWhen } from "@/types/applicant";
import { isApplicantScopedKey } from "@/lib/journey/applicantDataKeys";

type StepLike =
  | {
      applicant_scope?: ApplicantScope | string | null;
      applicant_visible_when?: ApplicantVisibleWhen | null;
      visible_when?: Record<string, unknown> | null;
      metadata?: Record<string, unknown> | null;
    }
  | null
  | undefined;

export interface StepApplicantRules {
  scope: ApplicantScope;
  applicantVisibleWhen: ApplicantVisibleWhen | undefined;
}

/**
 * Applicant-scoped conditions of a step's visible_when (e.g. step_3_11
 * `{ interviewOutcome: "approved" }`). On a per-person step they also decide WHO the
 * step is for: only the people whose own outcome matches.
 */
function personFactsFromVisibleWhen(
  visibleWhen: Record<string, unknown> | null | undefined
): Record<string, unknown[]> | undefined {
  if (!visibleWhen || typeof visibleWhen !== "object") return undefined;
  const facts: Record<string, unknown[]> = {};
  for (const [key, value] of Object.entries(visibleWhen)) {
    if (isApplicantScopedKey(key)) facts[key] = Array.isArray(value) ? value : [value];
  }
  return Object.keys(facts).length > 0 ? facts : undefined;
}

export function getStepApplicantRules(step: StepLike): StepApplicantRules {
  const meta = (step?.metadata ?? {}) as Record<string, unknown>;
  const rawScope = step?.applicant_scope ?? meta.applicant_scope;
  const scope: ApplicantScope = rawScope === "per_applicant" ? "per_applicant" : "case";
  let applicantVisibleWhen =
    (step?.applicant_visible_when ??
      (meta.applicant_visible_when as ApplicantVisibleWhen | undefined)) ||
    undefined;
  if (scope === "per_applicant") {
    const facts = personFactsFromVisibleWhen(
      step?.visible_when ?? (meta.visible_when as Record<string, unknown> | undefined)
    );
    if (facts) applicantVisibleWhen = { ...(applicantVisibleWhen || {}), facts };
  }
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
