// F-4: which case_data keys belong to ONE applicant vs the whole sibling case.

/**
 * Keys that belong to one applicant on per_applicant steps. Inside a per-applicant
 * step, writes to these keys go to case_data["applicants"][applicantId] instead of
 * the top-level key. Audit this list against each per-applicant step's tools before
 * launch.
 */
export const APPLICANT_SCOPED_KEYS: ReadonlySet<string> = new Set([
  "ds260ConfirmationNumber",
  "ds260SubmittedAt",
  "ds260Baseline",
  "ds260Confirmation",
  "waitDocsStatus",
  "cspaWatch",
  "ivFeeReceipt",
  "ivFeePaidAt",
  "civilDocsStatus",
  "med_date",
  "medicalBooking",
  "pccFiling",
  "medicalStatus",
  "pcc_received",
  "pccStatus",
  "polio_checks",
  "interviewOutcome",
  "outcome221gSubtype",
  "twentyTwoOneGSelections",
  "docReviewStatus",
]);

/** Always case-level, even inside a per-applicant step. */
export const CASE_SCOPED_KEYS: ReadonlySet<string> = new Set([
  "i130Receipt",
  "priorityDate",
  "nvcCaseNumber",
  "nvcCaseNum",
  "nvcInvoice",
  "agentChoice",
  "i864Status",
  "filingMethod",
]);

/** Server-owned keys the generic /api/case_data route must never accept. */
export const SERVER_OWNED_CASE_DATA_KEYS: ReadonlySet<string> = new Set([
  "applicants",
  "has_derivative_spouse",
  "has_derivative_children",
  "derivative_count",
  "has_applicant_age_16_plus",
  "has_applicant_needing_pcc",
]);

export function isApplicantScopedKey(key: string): boolean {
  return APPLICANT_SCOPED_KEYS.has(key) && !CASE_SCOPED_KEYS.has(key);
}
