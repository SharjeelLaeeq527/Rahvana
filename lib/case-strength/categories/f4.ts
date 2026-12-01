/**
 * F-4 (Sibling of U.S. Citizen) case-strength profile.
 *
 * Baseline profile registered in Phase 0 so the category contract validates `f-4.json`
 * from the start. Step-specific F-4 Chapter 2 checkers (priority date wait, CSPA watch,
 * per-applicant fees/DS-260/civil docs, and NVC submission gate) are layered onto
 * `F4_STEP_CHECKERS` as each step is implemented.
 */

import {
  COMMON_STEP_CHECKERS,
  COMMON_LOOK_AHEAD,
  type StepCheck,
  type StepChecker,
} from "../step-checkers";
import type { StepRefs } from "../eligibility-quest-detector";
import { DEFAULT_DOCUMENT_ESCALATION } from "../alert-gating";
import type { CrossFormField } from "../consistency";
import { COMMON_PHASE2_QUESTIONS, runCommonPhase2Checks } from "../consistency-intelligence";
import { IR5_EVIDENCE_REQUIREMENTS } from "@/lib/journey/evidence-gap/engine";
import { IR5_EVIDENCE_QUESTIONNAIRE } from "@/lib/journey/evidence-gap/types";
import { validateAndNormalizeDerivatives, type DerivativeInput } from "@/lib/candidate/derivatives";
import type { RiskFlag } from "../types";
import type { CaseStrengthProfile, RelationshipStrengthSignal } from "./types";

/** Sibling relationship signal (scoring driven by sibling civil documents, not marriage). */
export const siblingRelationshipSignal: RelationshipStrengthSignal = () => ({
  scoreDelta: 0,
  positiveSignals: [],
  riskFlags: [],
});

export const F4_BASELINE_FIELDS: CrossFormField[] = [
  { field: "petitionerDateOfBirth", label: "Petitioner (U.S. citizen sibling) date of birth" },
  { field: "beneficiaryDateOfBirth", label: "Principal sibling date of birth" },
];

export const F4_STEP_REFS: StepRefs = {
  documents: "Chapter 1 Step 2, Gather Required Documents",
  mainForm: "Chapter 1 Step 4, Fill Form I-130",
  reviewSubmit: "Chapter 1 Step 9, Review & Submit",
};

export function detectF4EligibilityRisks(): RiskFlag[] {
  return [];
}

const step_2_f4_pd_wait: StepChecker = ({ state }) => {
  const checks: StepCheck[] = [];
  const md = (state.metadata || {}) as Record<string, unknown>;
  const approvalDetails =
    md.approvalDetails && typeof md.approvalDetails === "object"
      ? (md.approvalDetails as Record<string, unknown>)
      : undefined;
  const pd =
    md.priorityDate ||
    md.uscis_priority_date ||
    approvalDetails?.priorityDate ||
    md.priority_date;

  if (!pd) {
    checks.push({
      level: "warning",
      title: "Record your I-130 priority date",
      hint: "Enter the Priority Date from your I-797C Receipt Notice or I-797 Approval Notice so Rahvana can compare it against the monthly F-4 Visa Bulletin.",
    });
    return checks;
  }

  if (md.priorityDateCurrent) {
    checks.push({
      level: "info",
      title: "Priority date is open for NVC action (1-year INA 203(g) rule)",
      hint: "Once NVC notifies you that a visa is available, pay fees, submit DS-260, or contact NVC within 1 year so your petition is not terminated under INA 203(g).",
    });
  } else {
    checks.push({
      level: "info",
      title: `Tracking F-4 priority date ${String(pd)}`,
      hint: "F-4 cases for Pakistan follow All Chargeability Areas on the monthly Visa Bulletin. Keep family details and passports updated while you wait.",
    });
  }

  return checks;
};

const step_2_f4_family_updates: StepChecker = ({ state }) => {
  const checks: StepCheck[] = [];
  const md = (state.metadata || {}) as Record<string, unknown>;
  const rawDerivatives = Array.isArray(md.f4Derivatives)
    ? (md.f4Derivatives as DerivativeInput[])
    : [];

  if (rawDerivatives.length > 0) {
    const check = validateAndNormalizeDerivatives(rawDerivatives);
    for (const err of check.errors) {
      checks.push({
        level: "critical",
        title: "Derivative eligibility issue",
        hint: err,
      });
    }
    for (const warn of check.warnings) {
      checks.push({
        level: "warning",
        title: "Child turned 21 - check CSPA protection",
        hint: warn,
      });
    }
  }

  const updates =
    md.f4FamilyUpdates && typeof md.f4FamilyUpdates === "object"
      ? (md.f4FamilyUpdates as Record<string, unknown>)
      : undefined;

  if (!updates?.contactConfirmed) {
    checks.push({
      level: "info",
      title: "Confirm family roster and contact details",
      hint: "Keep your sibling's spouse, unmarried children, and mailing/email addresses current with USCIS and NVC during the wait so your Welcome Letter is not missed.",
    });
  }

  return checks;
};

// `f-4.json` starts from the IR-5 step layout (no I-130A step, so step_1_14 does not exist).
const IR1_KEYS_WITH_OTHER_MEANING = new Set(["step_1_6", "step_1_8", "step_1_14"]);
const COMMON_FOR_F4: Record<string, StepChecker> = Object.fromEntries(
  Object.entries(COMMON_STEP_CHECKERS).filter(([key]) => !IR1_KEYS_WITH_OTHER_MEANING.has(key))
);

export const F4_STEP_CHECKERS: Record<string, StepChecker> = {
  ...COMMON_FOR_F4,
  step_1_5: COMMON_STEP_CHECKERS.step_1_6,
  step_1_7: COMMON_STEP_CHECKERS.step_1_8,
  step_1_11: COMMON_STEP_CHECKERS.step_1_12,
  step_1_12: COMMON_STEP_CHECKERS.step_1_13,
  step_1_13: COMMON_STEP_CHECKERS.step_1_14,
  step_2_f4_pd_wait,
  step_2_f4_family_updates,
};

export const F4_PROFILE: CaseStrengthProfile = {
  id: "f-4",
  label: "F-4, Sibling of U.S. Citizen",
  journeyTypes: ["F4", "F-4", "f-4"],
  stepCheckers: F4_STEP_CHECKERS,
  stepRefs: F4_STEP_REFS,
  baselineFields: F4_BASELINE_FIELDS,
  detectEligibilityRisks: detectF4EligibilityRisks,
  consistency: {
    phase2Questions: COMMON_PHASE2_QUESTIONS,
    runPhase2Checks: runCommonPhase2Checks,
  },
  evidence: {
    requirements: IR5_EVIDENCE_REQUIREMENTS,
    questionnaire: IR5_EVIDENCE_QUESTIONNAIRE,
  },
  strengthSignals: {
    relationship: siblingRelationshipSignal,
  },
  caseScore: { model: "weighted" },
  documentEscalation: DEFAULT_DOCUMENT_ESCALATION,
  lookAhead: COMMON_LOOK_AHEAD,
};
