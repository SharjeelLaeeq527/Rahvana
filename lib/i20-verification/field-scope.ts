import type { FinancialInformation } from "./types";

export type VerificationDocumentSource = "i20" | "passport" | "admission_letter";

const I20_REVIEW_FIELDS = new Set([
  "sevisId",
  "student.surnamePrimaryName",
  "student.givenName",
  "student.countryOfBirth",
  "student.countryOfCitizenship",
  "student.dateOfBirth",
  "school.schoolName",
  "school.schoolAddress",
  "school.schoolCode",
  "school.schoolApprovalDate",
  "program.educationLevel",
  "program.major1",
  "program.startOfClasses",
  "program.programStartDate",
  "program.programEndDate",
  "financials.estimatedCostsPeriod",
  "financials.tuitionAndFees",
  "financials.livingExpenses",
  "financials.dependentExpenses",
  "financials.otherExpenses",
  "financials.estimatedCostsTotal",
  "financials.studentFundingPeriod",
  "financials.personalFunds",
  "financials.fundsFromThisSchool",
  "financials.fundsFromAnotherSource",
  "financials.onCampusEmployment",
  "financials.studentFundingTotal",
]);
const PASSPORT_REVIEW_FIELDS = new Set([
  "surname",
  "givenNames",
  "nationality",
  "dateOfBirth",
]);

const I20_EXTRACTION_FIELDS: Record<string, Set<string>> = {
  student: new Set([
    "surnamePrimaryName",
    "givenName",
    "countryOfBirth",
    "countryOfCitizenship",
    "dateOfBirth",
  ]),
  school: new Set([
    "schoolName",
    "schoolAddress",
    "schoolCode",
    "schoolApprovalDate",
  ]),
  program: new Set([
    "educationLevel",
    "major1",
    "startOfClasses",
    "programStartDate",
    "programEndDate",
  ]),
  financials: new Set([
    "estimatedCostsPeriod",
    "tuitionAndFees",
    "livingExpenses",
    "dependentExpenses",
    "otherExpenses",
    "estimatedCostsTotal",
    "studentFundingPeriod",
    "personalFunds",
    "fundsFromThisSchool",
    "fundsFromAnotherSource",
    "onCampusEmployment",
    "studentFundingTotal",
  ]),
};

export function restrictReviewFields<T>(
  fields: Record<string, T>,
  source: VerificationDocumentSource,
): Record<string, T> {
  const allowed =
    source === "i20"
      ? I20_REVIEW_FIELDS
      : source === "passport"
        ? PASSPORT_REVIEW_FIELDS
        : null;

  return allowed
    ? Object.fromEntries(
        Object.entries(fields).filter(([key]) => allowed.has(key)),
      )
    : fields;
}

export function restrictOriginalExtraction(
  extraction: Record<string, unknown>,
  source: VerificationDocumentSource,
): Record<string, unknown> {
  if (source === "admission_letter") return extraction;

  if (source === "passport") {
    return Object.fromEntries(
      Object.entries(extraction).filter(([key]) => PASSPORT_REVIEW_FIELDS.has(key)),
    );
  }

  const scoped: Record<string, unknown> = {};
  if ("sevisId" in extraction) scoped.sevisId = extraction.sevisId;

  for (const [section, allowedFields] of Object.entries(I20_EXTRACTION_FIELDS)) {
    const value = extraction[section];
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    scoped[section] = Object.fromEntries(
      Object.entries(value).filter(([key]) => allowedFields.has(key)),
    );
  }

  return scoped;
}

export function restrictFinancialInformation(value: unknown): FinancialInformation {
  const record =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const sourceAliases: Record<string, FinancialInformation["primaryFundingSource"]> = {
    personal: "personal_savings",
    family: "parents_family",
    sponsor: "government_employer_sponsorship",
  };
  const source = record.primaryFundingSource;
  const acceptedSources = [
    "personal_savings",
    "parents_family",
    "scholarship",
    "education_loan",
    "government_employer_sponsorship",
    "other",
  ] as const;
  const acceptedSource =
    typeof source === "string"
      ? acceptedSources.find((candidate) => candidate === source)
      : undefined;
  const primaryFundingSource =
    acceptedSource
      ? acceptedSource
      : typeof source === "string"
        ? sourceAliases[source] ?? ""
        : "";
  const amount = record.availableFundingAmount;

  return {
    primaryFundingSource,
    availableFundingAmount:
      typeof amount === "number" && Number.isFinite(amount) && amount >= 0
        ? amount
        : null,
    currency: "USD",
    sponsorRelationship:
      typeof record.sponsorRelationship === "string" ? record.sponsorRelationship : "",
  };
}
