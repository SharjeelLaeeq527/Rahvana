/**
 * Step order rule used before a step (or a person on a per-person step) is marked done.
 *
 * Steps are completed strictly in order: every earlier active step must be complete first.
 *
 * The caller passes the ACTIVE steps in journey order (from getAllActiveSteps), so
 * `visible_when` is evaluated in exactly one place.
 */

export interface OrderedStepLike {
  step_key?: string;
  id?: string;
  step_name?: string;
  name?: string;
  is_required?: boolean;
}

export function stepKeyOf(step: OrderedStepLike): string {
  return step.step_key || step.id || "";
}

export interface PendingPrerequisite {
  key: string;
  name: string;
}

/**
 * The first earlier step that must be finished before `stepKey` can be marked done,
 * or null when nothing blocks it.
 */
export function findPendingPrerequisite(
  orderedActiveSteps: OrderedStepLike[],
  stepKey: string,
  completedSteps: { has(key: string): boolean }
): PendingPrerequisite | null {
  const idx = orderedActiveSteps.findIndex((s) => stepKeyOf(s) === stepKey);
  if (idx <= 0) return null;

  const blocker = orderedActiveSteps
    .slice(0, idx)
    .find((s) => !completedSteps.has(stepKeyOf(s)));
  if (!blocker) return null;
  const key = stepKeyOf(blocker);
  return { key, name: blocker.step_name || blocker.name || key };
}

/** Plain-ASCII toast text for a blocked completion. */
export function pendingPrerequisiteMessage(blocker: PendingPrerequisite): string {
  return `Finish "${blocker.name}" first. Steps are completed in order.`;
}

/**
 * Plain-language text for a refused per-person update (codes from
 * PATCH /api/steps/[id]/applicant-progress). Unknown codes fall back to `fallback`.
 */
export function applicantProgressErrorMessage(
  code: string | null | undefined,
  fallback: string
): string {
  switch (code) {
    case "UPGRADE_REQUIRED":
      return "Your plan does not include saving step progress. Upgrade to mark steps done.";
    case "UNKNOWN_APPLICANT":
      return "This person is no longer on the case. Refresh the page to load the current family list.";
    case "APPLICANT_NOT_ON_STEP":
      return "This step does not apply to this person. Pick someone from the list above.";
    case "PRINCIPAL_CANNOT_JOIN_LATER":
      return "The main applicant always comes now and cannot be marked as joining later.";
    case "NOT_F4":
    case "CASE_SCOPED_STEP":
      return "This step is completed once for the whole case, not per person. Refresh the page and try again.";
    case "NO_CANDIDATE":
      return "We could not find the sibling profile for this journey. Refresh the page and try again.";
    case "NOT_FOUND":
      return "This step was not found on your journey. Refresh the page and try again.";
    default:
      return fallback;
  }
}
