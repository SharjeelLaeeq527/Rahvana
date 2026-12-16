/**
 * F-4 (Sibling of U.S. Citizen) case-strength profile.
 *
 * Baseline profile registered in Phase 0 so the category contract validates `f-4.json`
 * from the start. Step-specific F-4 Chapter 2 checkers (priority date wait, CSPA watch,
 * per-applicant fees/DS-260/civil docs, and NVC submission gate) are layered onto
 * `F4_STEP_CHECKERS` as each step is implemented.
 */

import { isPlaceholderNvcValue } from "@/lib/journey/dashboard/caseFacts";
import {
  COMMON_STEP_CHECKERS,
  COMMON_LOOK_AHEAD,
  type StepCheck,
  type StepChecker,
} from "../step-checkers";
import type { StepRefs } from "../eligibility-quest-detector";
import { DEFAULT_DOCUMENT_ESCALATION } from "../alert-gating";
import { compareFields, type CrossFormField } from "../consistency";
import { analyzeCivilDocs, type CivilDocGroup } from "../civil-docs";
import { COMMON_PHASE2_QUESTIONS, runCommonPhase2Checks } from "../consistency-intelligence";
import {
  filterCivilDocGroupsForApplicant,
  resolveApplicantsList,
} from "@/app/components/journey-engine/journeyHelpers";
import type { ApplicantRelation } from "@/types/applicant";
import { IR5_EVIDENCE_REQUIREMENTS } from "@/lib/journey/evidence-gap/engine";
import { IR5_EVIDENCE_QUESTIONNAIRE } from "@/lib/journey/evidence-gap/types";
import { validateAndNormalizeDerivatives, type DerivativeInput } from "@/lib/candidate/derivatives";
import type { F4CspaWatchRecord } from "@/app/components/journey-engine/components/CspaWatchTool";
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

type QuestAnswers =
  | Record<string, Record<string, string | string[]> | undefined>
  | null
  | undefined;

/**
 * Maps the F-4 eligibility quest (f-4.json step_1_1) to advisory risk flags.
 * Severity follows the quest's own outcome for that answer: "stop" -> critical,
 * "review" -> warning, "caution" -> warning or advisory. Screens hidden by `show_if` are
 * pruned before saving, so a branch answer is only present when the user saw it.
 * Screen ids are F-4-specific (q1 petitioner, q2 relationship, q3 records, q4 screening).
 */
export function detectF4EligibilityRisks(
  answers: QuestAnswers,
  stepRefs: StepRefs = F4_STEP_REFS
): RiskFlag[] {
  const flags: RiskFlag[] = [];
  if (!answers) return flags;

  const get = (quest: string, screen: string): string | undefined => {
    const val = answers?.[quest]?.[screen];
    return typeof val === "string" ? val : undefined;
  };
  const getList = (quest: string, screen: string): string[] => {
    const val = answers?.[quest]?.[screen];
    if (Array.isArray(val)) return val;
    return typeof val === "string" ? [val] : [];
  };
  const isUnsure = (v: string | undefined) => v === "unsure";

  // ── q1: petitioner ───────────────────────────────────────────────────────
  const status = get("q1", "q1s1");
  if (status === "lpr") {
    flags.push({
      id: "f4_petitioner_not_citizen",
      title: "Petitioner is not yet a U.S. citizen",
      severity: "critical",
      advisory:
        "Only a U.S. citizen can file Form I-130 for a brother or sister. A permanent resident has no sibling category. The petitioner can file after naturalizing.",
      source_basis: "INA 203(a)(4); 8 CFR 204.1",
    });
  } else if (status === "other" || isUnsure(status)) {
    flags.push({
      id: "f4_petitioner_status_unclear",
      title: "Confirm the petitioner is a U.S. citizen",
      severity: "warning",
      advisory:
        "The petitioner must be a U.S. citizen when the I-130 is filed. Confirm their status with a U.S. passport, naturalization or citizenship certificate, or U.S. birth certificate before filing.",
      source_basis: "INA 203(a)(4)",
    });
  }

  const age = get("q1", "q1s2");
  if (age === "no") {
    flags.push({
      id: "f4_petitioner_under_21",
      title: "Petitioner is under 21",
      severity: "critical",
      advisory:
        "A U.S. citizen can petition for a brother or sister only once they are 21 or older. Wait until the petitioner's 21st birthday to file.",
      source_basis: "INA 201(b)(2)(A)(i); INA 203(a)(4)",
    });
  } else if (isUnsure(age)) {
    flags.push({
      id: "f4_petitioner_age_unclear",
      title: "Confirm the petitioner's age",
      severity: "warning",
      advisory:
        "Check the petitioner's date of birth. The petition can only be filed once they are 21.",
      source_basis: "INA 203(a)(4)",
    });
  }

  const proof = get("q1", "q1s4");
  if (proof === "no" || proof === "can_get" || isUnsure(proof)) {
    flags.push({
      id: "f4_citizenship_proof_missing",
      title: "Proof of U.S. citizenship is not yet available",
      severity: "warning",
      advisory: `The I-130 needs proof of citizenship: a U.S. passport, naturalization or citizenship certificate, or U.S. birth certificate. Add it in ${stepRefs.documents}.`,
      source_basis: "8 CFR 204.1(g)",
    });
  }

  const petitionerRecords = get("q1", "q1s5");
  if (petitionerRecords === "diff_no_proof" || isUnsure(petitionerRecords)) {
    flags.push({
      id: "f4_petitioner_record_mismatch",
      title: "Petitioner's records may be inconsistent",
      severity: "warning",
      advisory: `Differences in the petitioner's name, date of birth or parents' names between their citizenship proof and birth certificate need an explanation, such as a legal name-change record or a corrected document. Add it in ${stepRefs.documents}.`,
      source_basis: "8 CFR 204.1(f)",
    });
  }

  // ── q2: the sibling relationship ─────────────────────────────────────────
  const relation = get("q2", "q2s1");
  if (relation === "not_sibling") {
    flags.push({
      id: "f4_not_a_sibling",
      title: "Relationship does not qualify as F-4",
      severity: "critical",
      advisory:
        "F-4 covers only brothers and sisters who share at least one parent, by birth, a qualifying step-relationship, or a qualifying adoption. Cousins and in-laws do not qualify.",
      source_basis: "INA 203(a)(4); INA 101(b)(1)",
    });
  } else if (isUnsure(relation)) {
    flags.push({
      id: "f4_relationship_unclear",
      title: "Confirm the sibling relationship",
      severity: "warning",
      advisory:
        "The petitioner and the beneficiary must both have been the child of at least one common parent. Confirm the exact relationship before filing, it decides which documents you need.",
      source_basis: "INA 203(a)(4); INA 101(b)(1)",
    });
  }

  if (relation === "half_father") {
    const legitimated = get("q2", "q2s3");
    if (legitimated === "no") {
      flags.push({
        id: "f4_father_not_legitimated",
        title: "Paternal relationship not established",
        severity: "critical",
        advisory:
          "For half siblings related through the father, a sibling born outside the father's marriage counts only if legitimated before age 18, or if a genuine father-child relationship existed before that sibling turned 21 or married. If neither applies, the relationship does not qualify.",
        source_basis: "INA 101(b)(1)(C)-(D); 8 CFR 204.2(f)(2)",
      });
    } else if (isUnsure(legitimated)) {
      flags.push({
        id: "f4_father_legitimation_unclear",
        title: "Confirm legitimation or the father-child relationship",
        severity: "warning",
        advisory: `Gather proof of legitimation before age 18, or evidence of a genuine father-child relationship such as financial support, shared residence, and the father's acknowledgment of the child. Add it in ${stepRefs.documents}.`,
        source_basis: "INA 101(b)(1)(C)-(D); 8 CFR 204.2(f)(2)",
      });
    }
    // q2s2b: did each earlier marriage legally end before the later one?
    const priorMarriages = get("q2", "q2s2b");
    if (priorMarriages === "no" || isUnsure(priorMarriages)) {
      flags.push({
        id: "f4_prior_marriage_not_ended",
        title:
          priorMarriages === "no"
            ? "An earlier marriage may not have ended in time"
            : "Confirm how earlier marriages ended",
        severity: "warning",
        advisory: `If an earlier marriage of the father or either mother had not legally ended before a later marriage, the later marriage, and so the sibling relationship, may not be recognized. Have this reviewed before filing, and add the divorce, annulment or death records in ${stepRefs.documents}.`,
        source_basis: "INA 101(b)(1); 8 CFR 204.2(f)(2)",
      });
    }
    // q2s2c: was the father married to both mothers at the same time?
    const overlap = get("q2", "q2s2c");
    if (overlap === "overlapping" || isUnsure(overlap)) {
      flags.push({
        id: "f4_father_overlapping_marriages",
        title: "Father's marriages may have overlapped",
        severity: "warning",
        advisory:
          "When the father was married to both mothers at the same time, whether each sibling is treated as his legitimate child depends on the law of the place of birth or residence. Have this reviewed before filing, and keep the father's marriage record for each mother.",
        source_basis: "INA 101(b)(1)(C); 8 CFR 204.2(f)(2)",
      });
    }
  }

  if (relation === "step") {
    const before18 = get("q2", "q2s4");
    if (before18 === "no") {
      flags.push({
        id: "f4_step_marriage_after_18",
        title: "Step-relationship formed after age 18",
        severity: "critical",
        advisory:
          "A step-sibling relationship counts only if the marriage that created it took place before the stepchild sibling turned 18.",
        source_basis: "INA 101(b)(1)(B)",
      });
    } else if (isUnsure(before18)) {
      flags.push({
        id: "f4_step_marriage_date_unclear",
        title: "Confirm the date of the parents' marriage",
        severity: "warning",
        advisory:
          "Compare the date of the parents' marriage with the stepchild sibling's 18th birthday. The marriage must have taken place first.",
        source_basis: "INA 101(b)(1)(B)",
      });
    }
    const intact = get("q2", "q2s4b");
    if (intact === "ended_no_relationship" || isUnsure(intact)) {
      flags.push({
        id: "f4_step_marriage_ended",
        title: "Step-relationship marriage has ended",
        severity: "warning",
        advisory:
          "When the marriage that created the step-relationship has ended, the relationship may still count only if a family relationship between the step-siblings continues. Have this reviewed before filing.",
        source_basis: "INA 101(b)(1)(B)",
      });
    } else if (intact === "ended_continuing" && get("q2", "q2s4c") !== "yes") {
      flags.push({
        id: "f4_step_relationship_undocumented",
        title: "Continuing step-family relationship is not documented",
        severity: "warning",
        advisory: `The marriage that created the step-relationship has ended, so the relationship counts only if the family relationship continued, and you do not yet have evidence of it. Gather contact, visits, support or shared family events, add them in ${stepRefs.documents}, and have the case reviewed before filing.`,
        source_basis: "INA 101(b)(1)(B)",
      });
    } else if (intact === "ended_continuing") {
      flags.push({
        id: "f4_step_relationship_continuing",
        title: "Document the continuing step-family relationship",
        severity: "advisory",
        advisory: `Add evidence that the family relationship continued after the marriage ended, such as contact, visits, support, or shared family events, in ${stepRefs.documents}.`,
        source_basis: "INA 101(b)(1)(B)",
      });
    }
  }

  if (relation === "adopted") {
    const adoptionRules: Array<[string, string, string, string]> = [
      [
        "q2s5",
        "f4_adoption_age",
        "Adoption completed after the age limit",
        "An adoption counts only if it was completed before age 16, or before 18 when a birth sibling was adopted before 16 by the same adoptive parents.",
      ],
      [
        "q2s5b",
        "f4_adoption_custody",
        "Adoptive custody and residence requirement not met",
        "An adopted sibling must have had at least two years of legal custody and two years of joint residence with the adoptive parent.",
      ],
      [
        "q2s5c",
        "f4_adoption_no_common_parent",
        "Siblings do not share a parent",
        "Adopted siblings qualify only when both were, at some point, the child of the same parent, by birth or by adoption.",
      ],
      [
        "q2s5d",
        "f4_adoption_not_court_decree",
        "Guardianship order is not an adoption",
        "Only a final adoption decree from a court creates a qualifying adoption. A Pakistani guardianship order or an informal custody arrangement does not.",
      ],
    ];
    for (const [screen, id, title, advisory] of adoptionRules) {
      const v = get("q2", screen);
      if (v === "no") {
        flags.push({ id, title, severity: "critical", advisory, source_basis: "INA 101(b)(1)(E)" });
      } else if (isUnsure(v)) {
        flags.push({
          id: `${id}_unclear`,
          title: "Confirm the adoption requirements",
          severity: "warning",
          advisory: `${advisory} Add the final adoption decree and custody and residence evidence in ${stepRefs.documents}.`,
          source_basis: "INA 101(b)(1)(E)",
        });
      }
    }
  }

  const adoptedOut = get("q2", "q2s6");
  if (adoptedOut === "yes" || isUnsure(adoptedOut)) {
    flags.push({
      id: "f4_adopted_out",
      title: "Sibling adopted outside the family",
      severity: "warning",
      advisory:
        "If either sibling was adopted by another family, the legal link to the birth parents may have ended, which can break the sibling relationship for immigration. Have this reviewed before filing.",
      source_basis: "INA 101(b)(1)(E)",
    });
  }

  // ── q3: proving the relationship ─────────────────────────────────────────
  const records = getList("q3", "q3s1");
  const secondary = getList("q3", "q3s3");
  if (records.includes("none")) {
    flags.push({
      id: "f4_no_primary_records",
      title: "Primary relationship records are not available",
      severity: secondary.includes("none") ? "critical" : "warning",
      advisory: `Both siblings' birth certificates naming the shared parent are the main proof. If a record cannot be obtained, use a NADRA record-unavailability letter plus secondary evidence (Family Registration Certificate, early school or medical records, affidavits). Add them in ${stepRefs.documents}.`,
      source_basis: "8 CFR 103.2(b)(2); 8 CFR 204.2(f)(2)",
    });
  } else if (secondary.includes("none")) {
    flags.push({
      id: "f4_no_secondary_evidence",
      title: "No secondary evidence identified",
      severity: "advisory",
      advisory:
        "If a birth record is late-registered or inconsistent, USCIS may ask for secondary evidence. A NADRA Family Registration Certificate listing both siblings is a good start.",
      source_basis: "8 CFR 103.2(b)(2)",
    });
  }

  const parentName = get("q3", "q3s2");
  if (parentName === "diff_no_proof" || isUnsure(parentName)) {
    flags.push({
      id: "f4_parent_name_mismatch",
      title: "Shared parent's name differs between records",
      severity: "warning",
      advisory: `The shared parent's name should read the same on both birth records. For a spelling or name difference, add an explanation and supporting records (CNIC, FRC, affidavit) in ${stepRefs.documents}.`,
      source_basis: "8 CFR 204.2(f)(2)",
    });
  }

  const translations = get("q3", "q3s4");
  if (translations === "no" || translations === "can_get") {
    flags.push({
      id: "f4_translations_needed",
      title: "Certified English translations are needed",
      severity: "advisory",
      advisory:
        "Every document not in English (for example Urdu Nikah Nama or birth records) needs a full English translation with the translator's certification.",
      source_basis: "8 CFR 103.2(b)(3)",
    });
  }

  // ── q4: beneficiary screening and planning ───────────────────────────────
  const screening: Array<[string, string, string, string, string]> = [
    [
      "q4s1",
      "f4_immigration_history",
      "Prior immigration issue, disclose it",
      `Disclose every prior refusal, denial or removal in ${stepRefs.mainForm} and keep the records. Fraud or misrepresentation can create a permanent bar unless a waiver is available.`,
      "INA 212(a)(6)(C); INA 212(a)(9)",
    ],
    [
      "q4s2",
      "f4_criminal_history",
      "Criminal history, disclose it",
      "Collect certified court and police records for every incident. They are declared on the DS-260 and reviewed at the interview.",
      "INA 212(a)(2)",
    ],
    [
      "q4s3",
      "f4_unlawful_presence",
      "Prior U.S. status violation, a waiver may be needed",
      "Unlawful presence can trigger a 3- or 10-year bar after leaving the U.S. Review the full entry and exit history before the interview.",
      "INA 212(a)(9)(B)",
    ],
  ];
  for (const [screen, id, title, advisory, basis] of screening) {
    const v = get("q4", screen);
    if (v === "yes") {
      flags.push({ id, title, severity: "critical", advisory, source_basis: basis });
    } else if (isUnsure(v)) {
      flags.push({
        id: `${id}_unclear`,
        title: `${title.replace(/, .*$/, "")}, confirm the history`,
        severity: "warning",
        advisory,
        source_basis: basis,
      });
    }
  }

  const separate = get("q4", "q4s4");
  if (separate === "no" || isUnsure(separate)) {
    flags.push({
      id: "f4_separate_petition_per_sibling",
      title: "File a separate I-130 for each sibling",
      severity: "warning",
      advisory:
        "One I-130 covers one brother or sister, plus that sibling's own spouse and unmarried children under 21. Each other sibling needs their own petition.",
      source_basis: "8 CFR 204.1; INA 203(d)",
    });
  }

  const wait = get("q4", "q4s5");
  if (wait === "no" || isUnsure(wait)) {
    flags.push({
      id: "f4_long_wait",
      title: "Plan for the F-4 visa wait",
      severity: "advisory",
      advisory:
        "After approval, the case waits for the priority date to become current in the Visa Bulletin, currently well over a decade for most countries. Keep addresses, passports and family details current during the wait.",
      source_basis: "INA 203(a)(4); Visa Bulletin",
    });
  }

  return flags;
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

const step_2_f4_wait_docs: StepChecker = ({ state }) => {
  const checks: StepCheck[] = [];
  const md = (state.metadata || {}) as Record<string, unknown>;
  const applicantsMeta =
    md.applicants && typeof md.applicants === "object"
      ? (md.applicants as Record<
          string,
          {
            waitDocsStatus?: { passportStatus?: string; passportExpiryDate?: string };
            waitDocs?: { passportStatus?: string; passportExpiryDate?: string };
          }
        >)
      : {};

  const applicantsById = new Map(
    resolveApplicantsList(undefined, md).map((a) => [a.id, a])
  );

  let anyRecorded = false;
  for (const [appId, entry] of Object.entries(applicantsMeta)) {
    const wd = entry?.waitDocsStatus || entry?.waitDocs;
    if (!wd) continue;
    anyRecorded = true;
    const person = applicantsById.get(appId);
    const applicantLabel =
      person?.fullName?.trim() ||
      (appId === "principal" ? "Principal" : person?.relation || "Derivative");
    if (wd.passportStatus === "expired") {
      checks.push({
        level: "critical",
        title: `Expired passport recorded (${applicantLabel})`,
        hint: "Renew this applicant's passport before NVC opens the case; an unexpired passport is required for DS-260 and visa issuance.",
      });
    } else if (wd.passportStatus === "expiring_soon") {
      checks.push({
        level: "warning",
        title: `Passport expiring soon (${applicantLabel})`,
        hint: "Plan passport renewal early so at least 6 months of validity remains when NVC schedules your interview.",
      });
    } else if (wd.passportExpiryDate && /^\d{4}-\d{2}-\d{2}$/.test(wd.passportExpiryDate)) {
      const expiryMs = Date.parse(`${wd.passportExpiryDate}T00:00:00Z`);
      const sixMonthsMs = Date.now() + 180 * 24 * 60 * 60 * 1000;
      if (!Number.isNaN(expiryMs) && expiryMs < Date.now()) {
        checks.push({
          level: "critical",
          title: `Passport expired (${applicantLabel}, ${wd.passportExpiryDate})`,
          hint: "Renew this passport so your NVC and interview records are not delayed.",
        });
      } else if (!Number.isNaN(expiryMs) && expiryMs < sixMonthsMs) {
        checks.push({
          level: "warning",
          title: `Passport expires within 6 months (${applicantLabel}, ${wd.passportExpiryDate})`,
          hint: "Renew this passport soon to satisfy the 6-month travel validity requirement.",
        });
      }
    }
  }

  if (!anyRecorded) {
    checks.push({
      level: "info",
      title: "Record passport and NADRA status for each applicant",
      hint: "Save passport expiry dates and verify birth certificate spellings now, but wait until NVC opens before obtaining police certificates or medical exams.",
    });
  }

  return checks;
};

const step_2_f4_cspa_watch: StepChecker = ({ state }) => {
  const checks: StepCheck[] = [];
  const md = (state.metadata || {}) as Record<string, unknown>;
  const applicantsMeta =
    md.applicants && typeof md.applicants === "object"
      ? (md.applicants as Record<string, { cspaWatch?: F4CspaWatchRecord }>)
      : {};

  let anyCheck = false;
  for (const [, entry] of Object.entries(applicantsMeta)) {
    const rec = entry?.cspaWatch;
    if (!rec) continue;
    anyCheck = true;

    if (rec.status === "not_a_child") {
      checks.push({
        level: "critical",
        title: "Derivative child married (disqualified)",
        hint: "A married child cannot immigrate as an F-4 derivative. Update the family roster.",
      });
    } else if (rec.status === "aged_out") {
      checks.push({
        level: "critical",
        title: "Derivative child aged out under F-4 CSPA",
        hint: "CSPA age has passed 21. Consult a qualified U.S. immigration attorney about options.",
      });
    } else if (rec.status === "at_risk" || rec.status === "needs_review") {
      checks.push({
        level: "warning",
        title: "Child CSPA watch requires attention",
        hint: rec.soughtToAcquireDeadline
          ? `Seek to acquire (submit DS-260 or pay IV fee) before ${rec.soughtToAcquireDeadline} to preserve CSPA protection.`
          : `Monitor Final Action cutoff closely before ${rec.effectiveAgeOutDate || "the child's 21st birthday"}.`,
      });
    }
  }

  if (!anyCheck && (md.has_derivative_children || md.hasDerivativeChildren)) {
    checks.push({
      level: "info",
      title: "Run CSPA age watch for each derivative child",
      hint: "Enter each child's date of birth along with your I-130 Priority Date and Approval Date to monitor their CSPA protected-until date.",
    });
  }

  return checks;
};

const step_2_1: StepChecker = ({ state }) => {
  const checks: StepCheck[] = [];
  const md = (state.metadata || {}) as Record<string, unknown>;
  if (!md.nvcCaseNum || isPlaceholderNvcValue(md.nvcCaseNum)) {
    checks.push({
      level: "info",
      title: "Save your NVC Case Number and watch the 1-year INA 203(g) rule",
      hint: "One NVC Case Number covers your sibling and all accompanying derivatives. Once NVC notifies you that a visa is available, contact NVC or act in CEAC within 1 year to avoid termination.",
    });
  }
  return checks;
};

const step_2_2: StepChecker = ({ state }) => {
  const checks: StepCheck[] = [];
  const md = (state.metadata || {}) as Record<string, unknown>;
  const fee =
    md.nvcFeeStatus && typeof md.nvcFeeStatus === "object"
      ? (md.nvcFeeStatus as {
          aos?: string;
          iv?: string;
          ivByApplicant?: Record<string, string>;
        })
      : undefined;

  if (!fee) {
    checks.push({
      level: "info",
      title: "Record AOS ($120 case) and IV ($325 per accompanying person) fees",
      hint: "DS-260 and CEAC document upload unlock only after NVC fee payments post as Paid.",
    });
    return checks;
  }

  const aosStatus = (fee.aos || "").toLowerCase();
  if (aosStatus && aosStatus !== "paid") {
    checks.push({
      level: "info",
      title: `Affidavit of Support fee status: ${fee.aos}`,
      hint: "Wait for the $120 AOS fee to clear in CEAC so you can submit the financial sponsorship package.",
    });
  }

  if (fee.ivByApplicant && Object.keys(fee.ivByApplicant).length > 0) {
    const unpaid = Object.values(fee.ivByApplicant).filter(
      (v) => String(v || "").toLowerCase() !== "paid"
    );
    if (unpaid.length > 0) {
      checks.push({
        level: "info",
        title: `${unpaid.length} accompanying applicant IV fee(s) not yet Paid`,
        hint: "Each accompanying applicant needs a Paid $325 Immigrant Visa fee in CEAC before their DS-260 unlocks. Paying promptly also helps satisfy the 1-year CSPA sought-to-acquire rule.",
      });
    }
  } else if (fee.iv && fee.iv.toLowerCase() !== "paid") {
    checks.push({
      level: "info",
      title: `Immigrant Visa fee status: ${fee.iv}`,
      hint: "The $325 Immigrant Visa fee is required per accompanying applicant before DS-260 unlocks.",
    });
  }

  return checks;
};

const step_2_3: StepChecker = ({ state }) => {
  const checks: StepCheck[] = [];
  const md = (state.metadata || {}) as Record<string, unknown>;
  const i130 = md.consistencyBaseline as Record<string, unknown> | undefined;
  const applicantsMeta =
    md.applicants && typeof md.applicants === "object"
      ? (md.applicants as Record<
          string,
          {
            ds260Baseline?: Record<string, unknown>;
            ds260Confirmation?: { confirmationNumber?: string };
          }
        >)
      : {};
  const principalDs260 =
    applicantsMeta.principal?.ds260Baseline ||
    (md.ds260Baseline as Record<string, unknown> | undefined);

  if (!i130?.petitionerDateOfBirth && !i130?.beneficiaryDateOfBirth) {
    checks.push({
      level: "info",
      title: "Match I-130 dates and parents' names on every DS-260",
      hint: "Keep the petitioner's, principal sibling's, and shared parents' names and dates of birth identical across the I-130 and every family member's DS-260.",
    });
  } else if (principalDs260?.capturedAt) {
    const mismatches = compareFields(i130, principalDs260, F4_BASELINE_FIELDS);
    for (const m of mismatches) {
      checks.push({
        level: "critical",
        title: `DS-260 does not match I-130: ${m.label}`,
        hint: `I-130 says ${m.aValue}, DS-260 says ${m.bValue}. Correct one so both forms agree before submitting (9 FAM 504.4).`,
      });
    }
  }

  const confirmedCount = Object.values(applicantsMeta).filter(
    (entry) => Boolean(entry?.ds260Confirmation?.confirmationNumber)
  ).length;
  if (confirmedCount === 0) {
    checks.push({
      level: "info",
      title: "Save each applicant's DS-260 confirmation number",
      hint: "Every accompanying family member submits their own DS-260 in CEAC once their $325 IV fee shows Paid.",
    });
  }

  return checks;
};

const step_2_4: StepChecker = ({ state, uploadedDocuments, eligibilityAnswers, step }) => {
  type F4CivilDocGroup = CivilDocGroup & {
    items: Array<
      NonNullable<CivilDocGroup["items"]>[number] & {
        applicant_relations?: ApplicantRelation[];
        min_age?: number;
      }
    >;
  };

  const groups = (
    step as unknown as { tool_data?: { doc_list?: { groups?: F4CivilDocGroup[] } } }
  )?.tool_data?.doc_list?.groups;
  if (!groups || groups.length === 0) return [];

  const md = (state?.metadata || {}) as Record<string, unknown>;
  const applicantsMeta =
    md.applicants && typeof md.applicants === "object"
      ? (md.applicants as Record<string, Record<string, unknown>>)
      : {};
  const fallbackCivil = md.civilDocsStatus as Record<string, string> | undefined;

  const activeApplicants = resolveApplicantsList(undefined, md).filter(
    (app) => app.status === "active"
  );
  const targetApplicants =
    activeApplicants.length > 0
      ? activeApplicants
      : resolveApplicantsList(undefined, md).slice(0, 1);

  const multiPerson = targetApplicants.length > 1;
  const checks: StepCheck[] = [];
  const seenInfoDocIds = new Set<string>();

  for (const app of targetApplicants) {
    const appCivilStatus =
      (applicantsMeta[app.id]?.civilDocsStatus as Record<string, string> | undefined) ??
      (app.relation === "Principal" ? fallbackCivil : undefined);
    const filteredGroups = filterCivilDocGroupsForApplicant(groups, app);
    const issues = analyzeCivilDocs(filteredGroups, {
      civilDocsStatus: appCivilStatus,
      uploadedDocuments,
      eligibilityAnswers,
    });

    const label = app.fullName || app.relation;
    for (const issue of issues) {
      if (issue.level === "info") {
        if (seenInfoDocIds.has(issue.docId)) continue;
        seenInfoDocIds.add(issue.docId);
      }
      checks.push({
        level: issue.level,
        title:
          multiPerson && issue.level !== "info" ? `[${label}] ${issue.title}` : issue.title,
        hint: issue.hint,
        resolved: issue.resolved,
      });
    }
  }

  return checks;
};

const step_2_5: StepChecker = (ctx) => {
  const checks: StepCheck[] = COMMON_STEP_CHECKERS.step_2_5
    ? [...COMMON_STEP_CHECKERS.step_2_5(ctx)]
    : [];
  const md = (ctx.state?.metadata || {}) as Record<string, unknown>;
  const result = md.sponsorshipResult as
    | { householdSize?: number; isEligible?: boolean }
    | undefined;
  const activeImmigrants = resolveApplicantsList(undefined, md).filter(
    (a) => !a.removed && a.status === "active"
  ).length;
  const minExpectedHousehold = 1 + Math.max(1, activeImmigrants);

  if (result && typeof result.householdSize === "number" && result.householdSize < minExpectedHousehold) {
    checks.push({
      level: "warning",
      title: `Household size (${result.householdSize}) may omit accompanying F-4 family members`,
      hint: `Count the petitioner plus ${activeImmigrants} active accompanying intending immigrant(s) (minimum household size ${minExpectedHousehold}). Derivatives joining later are excluded until they immigrate.`,
    });
  } else if (!result && activeImmigrants > 1) {
    checks.push({
      level: "info",
      title: `Count all ${activeImmigrants} accompanying applicants in Form I-864`,
      hint: "Form I-864EZ cannot be used when the sibling is accompanied by a spouse or children; use Form I-864 and include them in Part 5 household size.",
    });
  }

  return checks;
};

const step_2_6: StepChecker = (ctx) => {
  const checks: StepCheck[] = COMMON_STEP_CHECKERS.step_2_6
    ? [...COMMON_STEP_CHECKERS.step_2_6(ctx)]
    : [];
  const md = (ctx.state?.metadata || {}) as Record<string, unknown>;
  const activeImmigrants = resolveApplicantsList(undefined, md).filter(
    (a) => !a.removed && a.status === "active"
  ).length;
  const selectedScenario = typeof md.selectedScenario === "string" ? md.selectedScenario : "";

  if (activeImmigrants > 1) {
    checks.push({
      level: "info",
      title: `Include all ${activeImmigrants} accompanying F-4 applicants on Form I-864`,
      hint:
        selectedScenario === "pet-only"
          ? "With accompanying derivatives, file standard Form I-864 (not Form I-864EZ) and attach clear IRS transcripts, W-2s, and U.S. domicile evidence for the petitioner."
          : "Ensure the petitioner and any joint sponsor or household member file complete Form I-864 / I-864A evidence covering the principal sibling and all active derivatives.",
    });
  }

  return checks;
};

const step_2_7: StepChecker = (ctx) => {
  const checks: StepCheck[] = COMMON_STEP_CHECKERS.step_2_7
    ? [...COMMON_STEP_CHECKERS.step_2_7(ctx)]
    : [];
  const md = (ctx.state?.metadata || {}) as Record<string, unknown>;
  const activeImmigrants = resolveApplicantsList(undefined, md).filter(
    (a) => !a.removed && a.status === "active"
  ).length;
  const result = md.sponsorshipResult as { isEligible?: boolean } | undefined;
  const jsCount = Number(md.jsCount ?? 0);
  const hhCount = Number(md.hhCount ?? 0);

  if (activeImmigrants > 1 && result && result.isEligible === false && jsCount === 0 && hhCount === 0) {
    checks.push({
      level: "info",
      title: `Cover all ${activeImmigrants} accompanying applicants with your sponsor setup`,
      hint: `Larger F-4 households raise the 125% guideline. A joint sponsor must qualify for their own household plus all ${activeImmigrants} accompanying applicants on a separate Form I-864, or a household member must combine income via Form I-864A.`,
    });
  } else if (activeImmigrants > 1 && (jsCount > 0 || hhCount > 0)) {
    checks.push({
      level: "info",
      title: `Include all ${activeImmigrants} accompanying F-4 applicants on joint/household forms`,
      hint: `Verify every joint sponsor's Form I-864 (or household member's Form I-864A) reflects the principal sibling and ${activeImmigrants - 1} active derivative(s); follow-to-join derivatives are excluded until they immigrate.`,
    });
  }

  return checks;
};

const step_2_8: StepChecker = (ctx) => {
  const md = (ctx.state?.metadata || {}) as Record<string, unknown>;
  const baseChecks = COMMON_STEP_CHECKERS.step_2_8 ? COMMON_STEP_CHECKERS.step_2_8(ctx) : [];
  const activeImmigrants = resolveApplicantsList(undefined, md).filter(
    (a) => !a.removed && a.status === "active"
  );
  const progressByStep = ctx.state?.applicantProgressByStep || {};
  const ds260Progress = progressByStep.step_2_3 || {};
  const civilProgress = progressByStep.step_2_4 || {};
  const done = (key: string) => Boolean(ctx.state?.completedSteps?.has?.(key));

  const missingDs260Names = activeImmigrants
    .filter((a) => ds260Progress[a.id]?.status !== "done")
    .map((a) => a.fullName || a.relation);
  const missingCivilNames = activeImmigrants
    .filter((a) => civilProgress[a.id]?.status !== "done")
    .map((a) => a.fullName || a.relation);

  const checks: StepCheck[] = [];
  for (const c of baseChecks) {
    // Replace generic Step 3 / Step 4 incomplete messages with F-4 per-applicant specifics when known
    if (c.title === "DS-260 not finished yet" && activeImmigrants.length > 0 && !done("step_2_3")) {
      const pendingLabel =
        missingDs260Names.length > 0 ? `: ${missingDs260Names.join(", ")}` : "";
      checks.push({
        level: "warning",
        title: `DS-260 not finished for all accompanying applicants`,
        hint: `Complete and submit Form DS-260 in Chapter 2 Step 7 before final NVC submission${pendingLabel}.`,
      });
      continue;
    }
    if (
      c.title === "Civil documents not all prepared" &&
      activeImmigrants.length > 0 &&
      !done("step_2_4")
    ) {
      const pendingLabel =
        missingCivilNames.length > 0 ? `: ${missingCivilNames.join(", ")}` : "";
      checks.push({
        level: "warning",
        title: `Civil documents not finished for all accompanying applicants`,
        hint: `Complete and upload required civil documents in Chapter 2 Step 8 before submitting${pendingLabel}.`,
      });
      continue;
    }
    checks.push(c);
  }

  // Catch cases where step completion flag was set or partial per-applicant tracking shows gaps
  if (done("step_2_3") && Object.keys(ds260Progress).length > 0 && missingDs260Names.length > 0) {
    checks.push({
      level: "warning",
      title: `DS-260 still pending for ${missingDs260Names.join(", ")}`,
      hint: "Confirm every active accompanying applicant has submitted Form DS-260 before pressing Submit Documents in CEAC.",
    });
  }
  if (done("step_2_4") && Object.keys(civilProgress).length > 0 && missingCivilNames.length > 0) {
    checks.push({
      level: "warning",
      title: `Civil documents still pending for ${missingCivilNames.join(", ")}`,
      hint: "Confirm every active accompanying applicant has all required civil records uploaded and assigned before submitting.",
    });
  }

  if (activeImmigrants.length > 1) {
    checks.push({
      level: "info",
      title: `Verify CEAC shows Submitted for all ${activeImmigrants.length} accompanying applicants`,
      hint: "Press Submit Documents in both the AOS and Civil Documents tabs so files do not stay stuck in Uploaded status.",
    });
  }

  return checks;
};

const step_2_9: StepChecker = ({ state }) => {
  const checks: StepCheck[] = [];
  const md = (state?.metadata || {}) as Record<string, unknown>;
  const activeImmigrants = resolveApplicantsList(undefined, md).filter(
    (a) => !a.removed && a.status === "active"
  ).length;

  if (!md.submissionSaved) {
    checks.push({
      level: "info",
      title: "Confirm CEAC submission status in Chapter 2 Step 12",
      hint: "Record your submission date once both the AOS and Civil Documents tabs show Submitted in CEAC.",
    });
  }

  if (activeImmigrants > 1) {
    checks.push({
      level: "info",
      title: `Monitor CEAC review messages for all ${activeImmigrants} accompanying applicants`,
      hint: "NVC can accept documents for some family members while flagging one derivative's civil document. Check each person's CEAC slot so no FE notice is missed.",
    });
  }

  return checks;
};

const step_2_10: StepChecker = ({ state }) => {
  const checks: StepCheck[] = [];
  const md = (state?.metadata || {}) as Record<string, unknown>;
  const activeImmigrants = resolveApplicantsList(undefined, md).filter(
    (a) => !a.removed && a.status === "active"
  ).length;

  if (!md.dqDate) {
    checks.push({
      level: "info",
      title: "Record your DQ date once every accompanying applicant is Accepted",
      hint:
        activeImmigrants > 1
          ? `Confirm all ${activeImmigrants} accompanying applicants and Form I-864 show Accepted in CEAC, then save your DQ date.`
          : "Confirm all submitted civil documents and Form I-864 show Accepted in CEAC, then save your DQ date.",
    });
  } else if (!md.priorityDateCurrent) {
    checks.push({
      level: "info",
      title: "Watch the F-4 Final Action Date after DQ",
      hint: "Documentary Qualification completes NVC review, but F-4 interviews are scheduled only after your priority date is current on Chart A (Final Action Dates).",
    });
  }

  return checks;
};

const step_2_11: StepChecker = ({ state }) => {
  const checks: StepCheck[] = [];
  const md = (state?.metadata || {}) as Record<string, unknown>;
  const activeImmigrants = resolveApplicantsList(undefined, md).filter(
    (a) => !a.removed && a.status === "active"
  ).length;

  if (!md.dqDate) {
    checks.push({
      level: "info",
      title: "Record your DQ date in Step 2.10",
      hint: "Saving your DQ date lets you compare your family case against U.S. Embassy Islamabad's Family-Sponsored Preference scheduling queue.",
    });
  }

  if (!md.priorityDateCurrent) {
    checks.push({
      level: "info",
      title: "Both DQ status and a current F-4 Final Action Date are required",
      hint: "For F-4 sibling cases, NVC schedules interviews only after your priority date is current on Chart A (Final Action Dates) and an Islamabad Family-Sponsored Preference slot opens.",
    });
  }

  if (activeImmigrants > 1) {
    checks.push({
      level: "info",
      title: `Keep passports valid for all ${activeImmigrants} accompanying applicants`,
      hint: "Ensure every accompanying applicant holds a passport valid at least 6 months beyond anticipated travel while waiting in the interview queue.",
    });
  }

  return checks;
};

const step_2_12: StepChecker = (ctx) => {
  const checks: StepCheck[] = COMMON_STEP_CHECKERS.step_2_12
    ? [...COMMON_STEP_CHECKERS.step_2_12(ctx)]
    : [];
  const md = (ctx.state?.metadata || {}) as Record<string, unknown>;
  const activeImmigrants = resolveApplicantsList(undefined, md).filter(
    (a) => !a.removed && a.status === "active"
  ).length;

  if (activeImmigrants > 1) {
    checks.push({
      level: "info",
      title: `Confirm all ${activeImmigrants} accompanying applicants are listed on the Interview Letter`,
      hint: "Verify the principal sibling and every active derivative appear on the NVC appointment notice. Contact the embassy or NVC immediately if any accompanying family member was omitted.",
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
  step_2_f4_wait_docs,
  step_2_f4_cspa_watch,
  step_2_1,
  step_2_2,
  step_2_3,
  step_2_4,
  step_2_5,
  step_2_6,
  step_2_7,
  step_2_8,
  step_2_9,
  step_2_10,
  step_2_11,
  step_2_12,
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
