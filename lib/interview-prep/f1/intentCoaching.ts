/**
 * 214(b) intent coaching for F-1 practice answers.
 *
 * INA 214(b) presumes every visa applicant intends to immigrate. A student must show
 * they intend to return home after the studies. This helper reads a practice answer
 * for signs of that: named home ties, a return plan, and phrases that suggest a plan
 * to stay in the United States.
 *
 * This is keyword coaching for practice only. It does NOT predict a visa decision and must
 * not be shown as one. Officers weigh the full case, including documents.
 */

export const RETURN_PLAN_TERMS = [
  "return to pakistan",
  "go back to pakistan",
  "come back to pakistan",
  "return home",
  "go back home",
  "back home",
  "after my studies",
  "after my degree",
  "after completing",
  "after graduating",
] as const;

export const HOME_TIE_TERMS = [
  "my family",
  "my parents",
  "my father",
  "my mother",
  "my business",
  "my job",
  "my company",
  "property",
  "my land",
  "my house",
  "my farm",
  "my shop",
] as const;

export const STAY_RISK_TERMS = [
  "stay in the us",
  "stay in the united states",
  "stay in america",
  "settle in the us",
  "settle in the united states",
  "permanent resident",
  "green card",
  "immigrate",
  "move to the us",
  "live in the us forever",
  "work in the us after",
] as const;

export interface IntentCoachingResult {
  hasReturnPlan: boolean;
  homeTiesNamed: string[];
  stayRiskPhrases: string[];
  tips: string[];
}

function normalise(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9()\s]/g, " ").replace(/\s+/g, " ").trim();
}

function findTerms(haystack: string, terms: readonly string[]): string[] {
  return terms.filter((term) => haystack.includes(term));
}

/** Coaching for one practice answer to an intent or ties question. */
export function coachIntentAnswer(answer: string | null | undefined): IntentCoachingResult {
  const text = normalise(answer ?? "");
  const hasReturnPlan = findTerms(text, RETURN_PLAN_TERMS).length > 0;
  const homeTiesNamed = findTerms(text, HOME_TIE_TERMS);
  const stayRiskPhrases = findTerms(text, STAY_RISK_TERMS);

  const tips: string[] = [];
  if (!text) {
    tips.push("Answer the question. A short answer that names your plan is better than silence.");
  } else {
    if (!hasReturnPlan) {
      tips.push("Say clearly what you plan to do when you return to Pakistan after your studies.");
    }
    if (homeTiesNamed.length === 0) {
      tips.push("Name specific ties to Pakistan, such as family, a job, a business or property.");
    }
    if (stayRiskPhrases.length > 0) {
      tips.push(
        "Your answer suggests a plan to stay in the US. Rephrase it around your plan to return, and only mention practical training if it applies to you."
      );
    }
  }

  return { hasReturnPlan, homeTiesNamed, stayRiskPhrases, tips };
}
