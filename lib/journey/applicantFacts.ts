// F-4: per-person case facts (interview outcome, 221(g) subtype, ...) for visibility rules.
//
// Inside a per-applicant step, applicant-scoped keys (lib/journey/applicantDataKeys.ts) are
// saved under case_data["applicants"][applicantId], not at the top level. Visibility rules
// that name such a key (e.g. step_3_11 `visible_when: { interviewOutcome: "approved" }`)
// must therefore look at each person's values, not only the case-level ones.
//
// Pure: imported by client components and API routes.

import type { JourneyApplicant } from "@/types/applicant";
import { APPLICANT_SCOPED_KEYS, isApplicantScopedKey } from "@/lib/journey/applicantDataKeys";

type Meta = Record<string, unknown> | null | undefined;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/** case_data["applicants"] as { applicantId -> values }, or {} when absent. */
export function getApplicantDataMap(metadata: Meta): Record<string, Record<string, unknown>> {
  const map = metadata?.applicants;
  if (!isPlainObject(map)) return {};
  const out: Record<string, Record<string, unknown>> = {};
  for (const [id, values] of Object.entries(map)) {
    if (isPlainObject(values)) out[id] = values;
  }
  return out;
}

/** Only the applicant-scoped keys of one person's saved values. */
function pickApplicantScoped(values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    if (isApplicantScopedKey(key) && value !== undefined) out[key] = value;
  }
  return out;
}

/**
 * The metadata views a step's `visible_when` is evaluated against: the case-level
 * metadata, plus one view per person (case metadata with that person's applicant-scoped
 * values on top). A step is visible when ANY view matches, so a 221(g) step shows as soon
 * as one person on the case has a 221(g), and the issuance step as soon as one is approved.
 * Journeys without per-person values (IR-1 / IR-2 / IR-5) get just [metadata].
 */
export function getVisibilityViews(metadata: Meta): Record<string, unknown>[] {
  const base = (metadata || {}) as Record<string, unknown>;
  const views: Record<string, unknown>[] = [base];
  for (const values of Object.values(getApplicantDataMap(metadata))) {
    const scoped = pickApplicantScoped(values);
    if (Object.keys(scoped).length > 0) views.push({ ...base, ...scoped });
  }
  return views;
}

/**
 * One person's values for applicant-scoped keys: their own value, else the case-level one
 * (older saves wrote the interview outcome at the top level). Applies the same 221(g)
 * rule as the step filter: an administrative-processing selection counts as "both".
 */
export function getApplicantFacts(metadata: Meta, applicantId: string): Record<string, unknown> {
  const base = (metadata || {}) as Record<string, unknown>;
  const own = getApplicantDataMap(metadata)[applicantId] || {};
  const facts: Record<string, unknown> = {};
  for (const key of APPLICANT_SCOPED_KEYS) {
    if (!isApplicantScopedKey(key)) continue;
    const value = own[key] !== undefined ? own[key] : base[key];
    if (value !== undefined) facts[key] = value;
  }
  const selections = facts.twentyTwoOneGSelections as { admin_processing?: unknown } | undefined;
  if (
    selections?.admin_processing &&
    (facts.outcome221gSubtype === "docs_requested" || !facts.outcome221gSubtype)
  ) {
    facts.outcome221gSubtype = "both";
  }
  return facts;
}

/**
 * Applicants with their `facts` attached, so per-person rules (getApplicantsForStep,
 * step progress) can filter on them. `facts` is transient: never saved.
 */
export function attachApplicantFacts(
  applicants: JourneyApplicant[],
  metadata: Meta
): JourneyApplicant[] {
  if (!metadata) return applicants;
  return applicants.map((a) => ({ ...a, facts: getApplicantFacts(metadata, a.id) }));
}
