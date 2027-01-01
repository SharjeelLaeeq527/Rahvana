/**
 * F-1 feedback for a mock interview session.
 *
 * Adds two practice signals to the session report for answers to F-1 questions:
 * brevity (answer length) and 214(b) intent coaching (home ties, return plan, stay risk).
 * Both are practice coaching only. Neither predicts a visa decision.
 *
 * Question ids are matched EXACTLY, not by prefix: the IR-1 bank also has `intent-*` ids
 * (for example `intent-move-us`), which must not get F-1 coaching.
 */

import { coachIntentAnswer, type IntentCoachingResult } from "./intentCoaching";
import { scoreBrevity, type BrevityResult } from "./brevity";
import {
  checkDs160Consistency,
  type Ds160ConsistencyResult,
  type Ds160FactField,
  type Ds160ReferenceFacts,
} from "./ds160Consistency";

/** Exact ids from data/interview-categories/f1-student/question-bank.json (intent and ties). */
export const F1_INTENT_QUESTION_IDS: readonly string[] = [
  "intent-home-ties",
  "intent-return-plan",
  "intent-us-stay",
  "intent-family-property",
];

/** Every F-1 question that gets brevity scoring. Intent coaching runs on the subset above. */
export const F1_FEEDBACK_QUESTION_IDS: readonly string[] = [
  ...F1_INTENT_QUESTION_IDS,
  "online-accounts",
  "online-consistency",
  "ds160-school-program",
  "ds160-cost-funding",
  "ds160-travel-refusal",
  "funding-deposit-source",
  "funding-sponsor-occupation",
  "funding-available-funds",
];

/**
 * Which DS-160 reference facts each F-1 question is compared against. Other questions get no
 * DS-160 comparison, so the facts are never checked against answers they do not apply to.
 */
export const F1_DS160_FACTS_BY_QUESTION: Readonly<Record<string, readonly Ds160FactField[]>> = {
  "ds160-school-program": ["schoolName", "programName", "startDate"],
  "ds160-cost-funding": ["annualCost"],
};

export interface F1FeedbackEvent {
  type: "question" | "opening" | "closing";
  questionId?: string;
  transcript: string;
  skipped: boolean;
}

export interface F1AnswerFeedback {
  questionId: string;
  brevity: BrevityResult;
  intent: IntentCoachingResult | null;
  /** DS-160 comparison for this answer. Null when no reference detail applies to it. */
  ds160: Ds160ConsistencyResult | null;
}

/**
 * no_details: no reference detail was entered (the report shows that DS-160 feedback is
 * unavailable). no_matching_answers: details were entered, but no question they apply to was
 * answered. checked: at least one DS-160 comparison ran.
 */
export type F1Ds160Status = "no_details" | "no_matching_answers" | "checked";

export interface F1SessionFeedback {
  answers: F1AnswerFeedback[];
  /** Average brevity score (0 to 100) over the answered F-1 questions. */
  averageBrevity: number;
  /** De-duplicated coaching tips across the intent answers. */
  intentTips: string[];
  ds160Status: F1Ds160Status;
}

const FEEDBACK_IDS = new Set(F1_FEEDBACK_QUESTION_IDS);
const INTENT_IDS = new Set(F1_INTENT_QUESTION_IDS);

/**
 * F-1 feedback for a session's question events. Returns null when the session has no
 * answered F-1 question, so the report does not show an empty F-1 section.
 */
export function buildF1SessionFeedback(
  events: F1FeedbackEvent[],
  ds160Facts?: Ds160ReferenceFacts | null
): F1SessionFeedback | null {
  const answers: F1AnswerFeedback[] = [];
  const hasDetails = Object.values(ds160Facts ?? {}).some((v) => (v ?? "").trim().length > 0);

  for (const event of events) {
    if (event.type !== "question" || event.skipped || !event.questionId) continue;
    if (!FEEDBACK_IDS.has(event.questionId)) continue;

    const brevity = scoreBrevity(event.transcript);
    if (brevity.band === "empty") continue;

    const intent = INTENT_IDS.has(event.questionId) ? coachIntentAnswer(event.transcript) : null;
    const ds160 = hasDetails ? compareDs160(event.questionId, event.transcript, ds160Facts ?? {}) : null;
    answers.push({ questionId: event.questionId, brevity, intent, ds160 });
  }

  if (answers.length === 0) return null;

  const intentTips: string[] = [];
  for (const answer of answers) {
    for (const tip of answer.intent?.tips ?? []) {
      if (!intentTips.includes(tip)) intentTips.push(tip);
    }
  }

  const averageBrevity = Math.round(
    answers.reduce((sum, a) => sum + a.brevity.score, 0) / answers.length
  );

  let ds160Status: F1Ds160Status = "no_details";
  if (hasDetails) {
    ds160Status = answers.some((a) => a.ds160) ? "checked" : "no_matching_answers";
  }

  return { answers, averageBrevity, intentTips, ds160Status };
}

/**
 * Runs the DS-160 helper for one question, using only the reference facts that question applies
 * to and that the applicant filled in. Returns null when there is nothing to compare.
 */
function compareDs160(
  questionId: string,
  transcript: string,
  facts: Ds160ReferenceFacts
): Ds160ConsistencyResult | null {
  const fields = F1_DS160_FACTS_BY_QUESTION[questionId];
  if (!fields) return null;
  const subset: Ds160ReferenceFacts = {};
  for (const field of fields) {
    const value = facts[field]?.trim();
    if (value) subset[field] = value;
  }
  if (Object.keys(subset).length === 0) return null;
  return checkDs160Consistency(subset, transcript);
}
