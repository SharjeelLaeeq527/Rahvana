export type ExtractionStatus =
  | "extracted"
  | "missing"
  | "unable_to_extract"
  | "needs_review"
  | "user_corrected"
  | "user_confirmed";

export interface FieldReview<T = unknown> {
  value: T | null;
  originalValue: T | null;
  status: ExtractionStatus;
  explanation?: string | null;
  confidence?: "high" | "medium" | "low" | null;
  evidence?: string | null;
  extractionMethod?: string | null;
  sourceDocument?: "i20" | "passport" | "admission_letter" | null;
}

export type I20SessionFields = Record<string, FieldReview>;
export type PassportSessionFields = Record<string, FieldReview>;
export type AdmissionSessionFields = Record<string, FieldReview>;

export interface FinancialInformation {
  primaryFundingSource:
    | "personal_savings"
    | "parents_family"
    | "scholarship"
    | "education_loan"
    | "government_employer_sponsorship"
    | "other"
    | "";
  availableFundingAmount: number | null;
  currency: "USD" | "PKR";
  sponsorRelationship: string;
  convertedAmountUsd?: number | null;
  exchangeRatePkrPerUsd?: number;
  exchangeEffectiveAt?: string;
  exchangeProvider?: "twelvedata";
}

export interface VerificationSession {
  id: string;
  journeyId: string | null;
  status: "draft" | "completed";
  currentStep: number;
  i20: I20SessionFields;
  passport: PassportSessionFields;
  admissionLetter: AdmissionSessionFields;
  financialInformation: FinancialInformation;
  createdAt: string;
  updatedAt: string;
}

export type ComparisonStatus =
  | "match"
  | "discrepancy"
  | "needs_review"
  | "not_comparable"
  | "not_available"
  | "not_applicable";

export type ComparisonAvailabilityReason =
  | "missing_from_source"
  | "unable_to_extract"
  | "not_comparable"
  | "not_applicable";

export interface ComparisonResult {
  category: "identity" | "school" | "program" | "sevis" | "financial";
  field: string;
  sourceA: { label: string; value: unknown };
  sourceB: { label: string; value: unknown };
  status: ComparisonStatus;
  explanation: string;
  recommendedAction?: string | null;
  availabilityReason?: ComparisonAvailabilityReason | null;
  unavailableSource?: string | null;
  reviewStatus?: "reviewed" | "not_marked_reviewed" | null;
}

export interface VerificationDocumentSummary {
  documentType: "i20" | "passport" | "admission_letter";
  label: string;
  status: "processed" | "not_provided";
  fieldCount: number;
  reviewedFieldCount: number;
}

export interface FinancialOverview {
  estimatedCosts: { amount: number | null; currency: string | null };
  applicantReportedFunding: {
    amount: number | null;
    currency: string;
    primaryFundingSource: FinancialInformation["primaryFundingSource"];
    sponsorRelationship: string | null;
    selfReported: true;
  };
  difference: { amount: number; currency: string } | null;
  supportingEvidenceStatus: "not_provided";
}

export interface VerificationReport {
  schemaVersion?: number;
  overallOutcome:
    | "completed_with_no_detected_discrepancies"
    | "review_required"
    | "discrepancies_found"
    | "incomplete";
  summary: string;
  comparisons: ComparisonResult[];
  documents?: VerificationDocumentSummary[];
  financialOverview?: FinancialOverview;
  missingInformation: string[];
  discrepancies: ComparisonResult[];
  recommendedNextSteps: string[];
  disclaimer: string;
  generatedAt: string;
}
