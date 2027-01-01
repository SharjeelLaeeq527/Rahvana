import type {
  ComparisonResult,
  ComparisonStatus,
  VerificationReport,
} from "./types";

export const REPORT_CATEGORY_ORDER: ComparisonResult["category"][] = [
  "identity",
  "school",
  "program",
  "sevis",
  "financial",
];

export const REPORT_CATEGORY_LABELS: Record<
  ComparisonResult["category"],
  string
> = {
  identity: "Identity information",
  school: "School information",
  program: "Academic program",
  sevis: "SEVIS information",
  financial: "Financial information",
};

export const REPORT_CATEGORY_DESCRIPTIONS: Record<
  ComparisonResult["category"],
  string
> = {
  identity: "I-20 compared with passport",
  school: "I-20 compared with admission letter",
  program: "I-20 compared with admission letter",
  sevis: "Local format check only",
  financial: "I-20 estimate compared with applicant-provided funding",
};

export interface ComparisonCounts {
  total: number;
  consistent: number;
  discrepancies: number;
  needsReview: number;
  unavailable: number;
  notComparable: number;
  notApplicable: number;
}

export function summarizeComparisons(
  comparisons: ComparisonResult[],
): ComparisonCounts {
  return comparisons.reduce<ComparisonCounts>(
    (counts, comparison) => {
      counts.total += 1;
      if (comparison.status === "match") counts.consistent += 1;
      if (comparison.status === "discrepancy") counts.discrepancies += 1;
      if (comparison.status === "needs_review") counts.needsReview += 1;
      if (comparison.status === "not_available") counts.unavailable += 1;
      if (comparison.status === "not_comparable") counts.notComparable += 1;
      if (comparison.status === "not_applicable") counts.notApplicable += 1;
      return counts;
    },
    {
      total: 0,
      consistent: 0,
      discrepancies: 0,
      needsReview: 0,
      unavailable: 0,
      notComparable: 0,
      notApplicable: 0,
    },
  );
}

export function reportOutcomeLabel(
  outcome: VerificationReport["overallOutcome"],
): string {
  switch (outcome) {
    case "completed_with_no_detected_discrepancies":
      return "No discrepancies detected";
    case "discrepancies_found":
      return "Differences found";
    case "review_required":
      return "Review recommended";
    case "incomplete":
      return "More information needed";
  }
}

export function reportOutcomeDescription(
  outcome: VerificationReport["overallOutcome"],
): string {
  switch (outcome) {
    case "completed_with_no_detected_discrepancies":
      return "No differences were found among the values that could be compared. This does not authenticate documents or verify official records.";
    case "discrepancies_found":
      return "Some values differ across the documents provided. Review the affected categories and compare the original documents.";
    case "review_required":
      return "Some values need manual review or could not be reliably compared.";
    case "incomplete":
      return "There is not enough comparable information to complete all checks.";
  }
}

export function comparisonStatusLabel(status: ComparisonStatus): string {
  switch (status) {
    case "match":
      return "Consistent";
    case "discrepancy":
      return "Difference found";
    case "needs_review":
      return "Needs review";
    case "not_comparable":
      return "Not comparable";
    case "not_available":
      return "Unavailable";
    case "not_applicable":
      return "Not applicable";
  }
}

export function comparisonPriority(status: ComparisonStatus): number {
  switch (status) {
    case "discrepancy":
      return 0;
    case "needs_review":
    case "not_comparable":
      return 1;
    case "not_available":
      return 2;
    case "match":
      return 3;
    case "not_applicable":
      return 4;
  }
}

export function formatCurrency(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return `${currency} ${amount.toLocaleString("en-US")}`;
  }
}

export function formatComparisonValue(value: unknown): string {
  if (value == null || value === "") return "Not available";
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  if (typeof value !== "object" || Array.isArray(value)) {
    return "Not available";
  }

  const record = value as Record<string, unknown>;
  if (typeof record.amount === "number" && typeof record.currency === "string") {
    return formatCurrency(record.amount, record.currency);
  }
  if (typeof record.value === "number") {
    return typeof record.currency === "string"
      ? formatCurrency(record.value, record.currency)
      : String(record.value);
  }
  if (typeof record.iso === "string") return record.iso;
  if (typeof record.normalized === "string") return record.normalized;
  if (typeof record.raw === "string") return record.raw;
  if (typeof record.original === "string") return record.original;
  return "Details are available in the source document";
}

export function formatReportDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
