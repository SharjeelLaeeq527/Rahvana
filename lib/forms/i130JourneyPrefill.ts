/**
 * I-130 answers that can be suggested from what the user already told the journey.
 *
 * These are suggestions only: the form shows the question with the answer pre-selected, and the
 * user can change it. A value the user already chose (a saved draft) is never overwritten.
 */

import { getBaseVisaCategory } from "@/lib/candidate/visaCategory";

/** Where QuestRenderer saves the eligibility quest answers (`questAnswers_${suite.id}`). */
export const ELIGIBILITY_ANSWERS_KEY = "questAnswers_eligibility-suite";

/** F-4 eligibility quest, screen q2s1: "How are the petitioner and the beneficiary related?" */
const BIRTH_OR_STEP_SIBLING = new Set(["full", "half_mother", "half_father", "step"]);

/**
 * I-130 Part 1, item 1.a ("Are you related through adoption?") from the F-4 eligibility quest.
 * Adopted sibling = "Yes"; full, half or step sibling = "No"; anything else (unsure, not a
 * sibling, not answered) = null, so the user answers it on the form.
 */
export function siblingAdoptionFromEligibility(
  metadata: Record<string, unknown> | null | undefined
): "Yes" | "No" | null {
  const answers = metadata?.[ELIGIBILITY_ANSWERS_KEY] as
    | Record<string, Record<string, unknown> | undefined>
    | undefined;
  const relation = answers?.q2?.q2s1;
  if (relation === "adopted") return "Yes";
  if (typeof relation === "string" && BIRTH_OR_STEP_SIBLING.has(relation)) return "No";
  return null;
}

/** Suggested I-130 answers for this journey, keyed by form field key. */
export function getI130JourneyPrefill(
  journeyCategory: string | null | undefined,
  metadata: Record<string, unknown> | null | undefined
): Record<string, string> {
  const prefill: Record<string, string> = {};
  if (getBaseVisaCategory(journeyCategory || "") === "F-4") {
    const siblingAdoption = siblingAdoptionFromEligibility(metadata);
    if (siblingAdoption) prefill.sibling_adoption = siblingAdoption;
  }
  return prefill;
}

/** Fill only the fields that are still empty, so a saved answer always wins. */
export function applyPrefillToEmptyFields<T extends Record<string, unknown>>(
  data: T,
  prefill: Record<string, string> | null | undefined
): T {
  if (!prefill) return data;
  const out: Record<string, unknown> = { ...data };
  for (const [key, value] of Object.entries(prefill)) {
    const current = out[key];
    if (current === undefined || current === null || current === "") out[key] = value;
  }
  return out as T;
}
