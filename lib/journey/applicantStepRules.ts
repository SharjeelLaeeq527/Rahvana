import { ConfigLoader } from "@/lib/journey/config-loader";
import { journeyConfigPathFor } from "@/lib/journey/journeyConfig";
import { getStepApplicantRules, type StepApplicantRules } from "@/lib/journey/applicantScope";

type RawStepRules = {
  step_key: string;
  applicant_scope?: string;
  applicant_visible_when?: unknown;
  visible_when?: Record<string, unknown>;
};

const rulesCache = new Map<string, Map<string, RawStepRules>>();

function rawStepsFor(journeyType: string): Map<string, RawStepRules> {
  const path = journeyConfigPathFor(journeyType);
  const hit = rulesCache.get(path);
  if (hit) return hit;
  const map = new Map<string, RawStepRules>();
  try {
    const raw = ConfigLoader.loadJourneyJSON(path);
    for (const chapter of raw.chapters || []) {
      for (const step of (chapter.steps || []) as unknown as RawStepRules[]) {
        if (step?.step_key) map.set(step.step_key, step);
      }
    }
  } catch (err) {
    console.warn(`[applicantStepRules] could not load ${path}:`, err);
  }
  rulesCache.set(path, map);
  return map;
}

/**
 * Scope rules for a seeded step: the JSON config by step_key (the source of truth, same
 * rules the client reads, including per-person facts derived from its visible_when), then
 * the metadata copied onto the row at seed time. Seeded metadata is never refreshed, so it
 * goes stale when the JSON changes.
 */
export function resolveServerStepRules(
  step: { step_key: string; metadata?: Record<string, unknown> | null },
  journeyType: string
): StepApplicantRules {
  const raw = rawStepsFor(journeyType).get(step.step_key);
  return raw ? getStepApplicantRules(raw as never) : getStepApplicantRules(step);
}
