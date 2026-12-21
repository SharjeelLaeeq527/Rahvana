/**
 * DS-160 and I-20 consistency checks for F-1 practice answers.
 *
 * The applicant enters the reference facts (school, program, start date, annual cost).
 * A practice answer is checked for each fact. A missing fact means the answer may not
 * match the application, so the applicant should re-check it before the real interview.
 *
 * This is text matching for practice. It does not check the official forms, and it does not
 * predict a decision.
 */

export interface Ds160ReferenceFacts {
  schoolName?: string;
  programName?: string;
  startDate?: string;
  annualCost?: string;
}

export type Ds160FactField = keyof Ds160ReferenceFacts;

export interface Ds160ConsistencyCheck {
  field: Ds160FactField;
  expected: string;
  found: boolean;
}

export interface Ds160ConsistencyResult {
  checks: Ds160ConsistencyCheck[];
  mismatches: Ds160FactField[];
  /** True when every fact that was provided appears in the answer. */
  consistent: boolean;
}

const FIELDS: Ds160FactField[] = ["schoolName", "programName", "startDate", "annualCost"];

function squash(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

/** Digits only, so "US$ 25,000" and "25000" compare equal. */
function digitsOnly(text: string): string {
  return text.replace(/[^0-9]/g, "");
}

function factFound(field: Ds160FactField, expected: string, answer: string): boolean {
  if (field === "annualCost") {
    const wanted = digitsOnly(expected);
    return wanted.length > 0 && digitsOnly(answer).includes(wanted);
  }
  const wanted = squash(expected);
  return wanted.length > 0 && squash(answer).includes(wanted);
}

/**
 * Checks one practice answer against the reference facts. Only facts the applicant filled
 * in are checked; empty facts are skipped, not reported as mismatches.
 */
export function checkDs160Consistency(
  facts: Ds160ReferenceFacts,
  answer: string | null | undefined
): Ds160ConsistencyResult {
  const text = answer ?? "";
  const checks: Ds160ConsistencyCheck[] = [];
  for (const field of FIELDS) {
    const expected = facts[field]?.trim();
    if (!expected) continue;
    checks.push({ field, expected, found: factFound(field, expected, text) });
  }
  const mismatches = checks.filter((c) => !c.found).map((c) => c.field);
  return { checks, mismatches, consistent: mismatches.length === 0 };
}
