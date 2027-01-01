import type {
  AdmissionSessionFields,
  ComparisonAvailabilityReason,
  ComparisonResult,
  ComparisonStatus,
  FieldReview,
  FinancialInformation,
  FinancialOverview,
  I20SessionFields,
  PassportSessionFields,
  VerificationDocumentSummary,
  VerificationReport,
} from "./types";

type SourceValue = {
  label: string;
  value: unknown;
  field?: FieldReview;
  documentProvided: boolean;
};

function valueOf(field?: FieldReview): unknown {
  return field?.value ?? null;
}

function fieldByAliases(
  fields: Record<string, FieldReview>,
  aliases: string[],
): FieldReview | undefined {
  for (const alias of aliases) {
    if (fields[alias]) return fields[alias];
  }
  return undefined;
}

function normalizeText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();
  return normalized || null;
}

function normalizeCountry(value: unknown): string | null {
  const normalized = normalizeText(value);
  if (!normalized) return null;

  const aliases: Record<string, string> = {
    PAKISTANI: "PAKISTAN",
    INDIAN: "INDIA",
    BANGLADESHI: "BANGLADESH",
    CHINESE: "CHINA",
    NEPALESE: "NEPAL",
    VIETNAMESE: "VIETNAM",
    NIGERIAN: "NIGERIA",
    IRANIAN: "IRAN",
    IRAQI: "IRAQ",
    JAPANESE: "JAPAN",
    KOREAN: "KOREA",
    INDONESIAN: "INDONESIA",
    THAI: "THAILAND",
    TURKISH: "TURKEY",
    EGYPTIAN: "EGYPT",
    GERMAN: "GERMANY",
    FRENCH: "FRANCE",
    BRAZILIAN: "BRAZIL",
    MEXICAN: "MEXICO",
    CANADIAN: "CANADA",
    AMERICAN: "UNITEDSTATES",
    UNITEDSTATESOFAMERICA: "UNITEDSTATES",
    BRITISH: "UNITEDKINGDOM",
    UK: "UNITEDKINGDOM",
  };

  return aliases[normalized] ?? normalized;
}

function normalizeDateText(value: string): string | null {
  const trimmed = value.trim();
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    return isoDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  const numericMatch = trimmed.match(/^(\d{1,2})([/.-])(\d{1,2})\2(\d{4})$/);
  if (!numericMatch) return null;

  const first = Number(numericMatch[1]);
  const second = Number(numericMatch[3]);
  const year = Number(numericMatch[4]);
  const month = first > 12 && second <= 12 ? second : first;
  const day = first > 12 && second <= 12 ? first : second;
  return isoDate(year, month, day);
}

function isoDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const normalized =
    `${String(year).padStart(4, "0")}-` +
    `${String(month).padStart(2, "0")}-` +
    String(day).padStart(2, "0");
  const date = new Date(`${normalized}T00:00:00.000Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return normalized;
}

function normalizedDate(value: unknown): string | null {
  if (typeof value === "string") return normalizeDateText(value);
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const record = value as {
    iso?: unknown;
    normalized?: unknown;
    raw?: unknown;
    original?: unknown;
  };
  for (const candidate of [record.iso, record.normalized, record.raw, record.original]) {
    if (typeof candidate !== "string") continue;
    const date = normalizeDateText(candidate);
    if (date) return date;
  }

  return null;
}

function readableDate(value: unknown): string | null {
  if (typeof value === "string") return value.trim() || null;
  if (!value || typeof value !== "object") return null;

  const date = value as {
    iso?: unknown;
    normalized?: unknown;
    raw?: unknown;
    original?: unknown;
  };
  if (typeof date.iso === "string" && date.iso) return date.iso;
  if (typeof date.normalized === "string" && date.normalized) return date.normalized;
  if (typeof date.raw === "string" && date.raw) return date.raw;
  return typeof date.original === "string" && date.original
    ? date.original
    : null;
}

function isUncertain(field?: FieldReview): boolean {
  return field?.status === "needs_review" || field?.status === "unable_to_extract";
}

function reviewStatus(
  fields: Array<FieldReview | undefined>,
): ComparisonResult["reviewStatus"] {
  const availableFields = fields.filter(
    (field): field is FieldReview => Boolean(field),
  );
  if (availableFields.length === 0) return null;
  if (
    availableFields.every(
      (field) =>
        field.status === "user_confirmed" || field.status === "user_corrected",
    )
  ) {
    return "reviewed";
  }
  return "not_marked_reviewed";
}

function readableValue(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return "an extracted value";
  }

  const record = value as Record<string, unknown>;
  const date = readableDate(record);
  if (date) return date;

  const amount = amountValue(record);
  if (amount !== null) {
    const currency = amountCurrency(record);
    return currency ? `${currency} ${amount.toLocaleString("en-US")}` : String(amount);
  }

  return "an extracted value";
}

function unavailableComparison(
  category: ComparisonResult["category"],
  field: string,
  a: SourceValue,
  b: SourceValue,
): ComparisonResult {
  const unavailable = [a, b].filter((source) => source.value == null);
  const extractionFailed = unavailable.filter(
    (source) => source.field?.status === "unable_to_extract",
  );
  const reason: ComparisonAvailabilityReason = extractionFailed.length
    ? "unable_to_extract"
    : "missing_from_source";
  const unavailableSource = (extractionFailed.length ? extractionFailed : unavailable)
    .map((source) => source.label)
    .join(", ");
  const available = [a, b].find((source) => source.value != null);
  let explanation: string;

  if (reason === "unable_to_extract") {
    explanation = `The ${field} could not be read from ${unavailableSource}. It may still appear in that document.`;
  } else if (available) {
    explanation = `${field} is present in ${available.label} (${readableValue(available.value)}) but was not found in ${unavailableSource}.`;
  } else {
    const documentsNotProvided = unavailable
      .filter((source) => !source.documentProvided)
      .map((source) => source.label);
    explanation =
      documentsNotProvided.length > 0
        ? `No ${documentsNotProvided.join(" or ")} was provided for this review, so ${field} could not be checked there.`
        : `${field} was not found in either source document.`;
  }

  return {
    category,
    field,
    sourceA: { label: a.label, value: a.value },
    sourceB: { label: b.label, value: b.value },
    status: "not_available",
    explanation,
    availabilityReason: reason,
    unavailableSource,
    reviewStatus: reviewStatus([a.field, b.field]),
    recommendedAction:
      reason === "unable_to_extract"
        ? `Check the original ${unavailableSource} or provide a clearer copy; extraction failure does not mean ${field} is absent.`
        : `Check whether ${field} should appear in ${unavailableSource} and review the original document if needed.`,
  };
}

function compareText(
  category: ComparisonResult["category"],
  field: string,
  a: SourceValue,
  b: SourceValue,
  normalize: (value: unknown) => string | null = normalizeText,
): ComparisonResult {
  if (a.value == null || b.value == null) {
    return unavailableComparison(category, field, a, b);
  }

  if (isUncertain(a.field) || isUncertain(b.field)) {
    return {
      category,
      field,
      sourceA: { label: a.label, value: a.value },
      sourceB: { label: b.label, value: b.value },
      status: "needs_review",
      explanation: `The ${field} was extracted with uncertainty and needs a manual check against the original documents.`,
      reviewStatus: reviewStatus([a.field, b.field]),
      recommendedAction: `Compare the ${field} on both original documents before relying on this result.`,
    };
  }

  const match = normalize(a.value) === normalize(b.value);
  const status: ComparisonStatus = match ? "match" : "discrepancy";
  return {
    category,
    field,
    sourceA: { label: a.label, value: a.value },
    sourceB: { label: b.label, value: b.value },
    status,
    explanation: match
      ? `The ${field} is consistent across both documents.`
      : `The ${field} on the ${a.label} differs from the value on the ${b.label}.`,
    reviewStatus: reviewStatus([a.field, b.field]),
    recommendedAction: match
      ? null
      : category === "identity"
        ? "Compare both original documents. If the I-20 contains an error, ask your designated school official about correction."
        : category === "school"
          ? "Compare the official school records and contact the school's international office if the difference remains unclear."
          : "Confirm the program details with the school's admissions or international student office before requesting a correction.",
  };
}

function compareDate(
  field: string,
  a: SourceValue,
  b: SourceValue,
  category: ComparisonResult["category"] = "program",
): ComparisonResult {
  if (a.value == null || b.value == null) {
    return unavailableComparison(category, field, a, b);
  }

  if (isUncertain(a.field) || isUncertain(b.field)) {
    return {
      category,
      field,
      sourceA: { label: a.label, value: readableDate(a.value) },
      sourceB: { label: b.label, value: readableDate(b.value) },
      status: "needs_review",
      explanation: `${field} has extraction uncertainty and needs a manual check.`,
      reviewStatus: reviewStatus([a.field, b.field]),
      recommendedAction: "Compare the dates on the original documents and confirm the intended academic term with the school.",
    };
  }

  const aDate = normalizedDate(a.value);
  const bDate = normalizedDate(b.value);
  const aText = readableDate(a.value);
  const bText = readableDate(b.value);
  const exactTextMatch =
    normalizeText(aText) !== null && normalizeText(aText) === normalizeText(bText);

  if (!aDate || !bDate) {
    if (exactTextMatch) {
      return {
        category,
        field,
        sourceA: { label: a.label, value: aText },
        sourceB: { label: b.label, value: bText },
        status: "match",
        explanation: `The ${field.toLowerCase()} text is the same in both documents, although it was not normalized to a full date.`,
        reviewStatus: reviewStatus([a.field, b.field]),
      };
    }

    return {
      category,
      field,
      sourceA: { label: a.label, value: aText },
      sourceB: { label: b.label, value: bText },
      status: "not_comparable",
      explanation: `At least one ${field.toLowerCase()} is a term or unnormalized date, so the values cannot be reliably compared as calendar dates.`,
      availabilityReason: "not_comparable",
      reviewStatus: reviewStatus([a.field, b.field]),
      recommendedAction: "Review both original values and confirm the academic term or date with the school.",
    };
  }

  const match = aDate === bDate;
  return {
    category,
    field,
    sourceA: { label: a.label, value: aDate },
    sourceB: { label: b.label, value: bDate },
    status: match ? "match" : "discrepancy",
    explanation: match
      ? `The ${field.toLowerCase()} is consistent across both documents.`
      : `The ${field.toLowerCase()} differs between the ${a.label} and ${b.label}.`,
    reviewStatus: reviewStatus([a.field, b.field]),
    recommendedAction: match
      ? null
      : "Compare the original dates and confirm the intended program schedule with the school.",
  };
}

function documentSummary(
  documentType: VerificationDocumentSummary["documentType"],
  label: string,
  fields: Record<string, FieldReview>,
): VerificationDocumentSummary {
  const values = Object.values(fields);
  return {
    documentType,
    label,
    status: values.length > 0 ? "processed" : "not_provided",
    fieldCount: values.length,
    reviewedFieldCount: values.filter(
      (field) =>
        field.status === "user_confirmed" || field.status === "user_corrected",
    ).length,
  };
}

function amountValue(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (!value || typeof value !== "object") return null;
  const amount = (value as { value?: unknown }).value;
  return typeof amount === "number" && Number.isFinite(amount) ? amount : null;
}

function amountCurrency(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const currency = (value as { currency?: unknown }).currency;
  return typeof currency === "string" && currency ? currency.toUpperCase() : null;
}

function financialComparison(
  estimatedTotalField: FieldReview | undefined,
  financial: FinancialInformation,
): { comparison: ComparisonResult; overview: FinancialOverview } {
  const estimatedCosts = amountValue(valueOf(estimatedTotalField));
  const estimatedCurrency =
    amountCurrency(valueOf(estimatedTotalField)) ??
    (estimatedCosts == null ? null : "USD");
  
  const fundingAmount = financial.availableFundingAmount;
  const fundingCurrency = financial.currency || null;
  
  // Use converted amount if PKR with conversion available
  const fundingAmountInUsd =
    fundingCurrency === "PKR" && financial.convertedAmountUsd
      ? financial.convertedAmountUsd
      : fundingCurrency === "USD"
        ? fundingAmount
        : null;
  
  const sameCurrency =
    estimatedCurrency !== null &&
    fundingCurrency !== null &&
    (estimatedCurrency === fundingCurrency ||
      (fundingCurrency === "PKR" && estimatedCurrency === "USD" && fundingAmountInUsd !== null));
  
  const difference =
    estimatedCosts !== null && fundingAmount !== null && sameCurrency
      ? {
          amount: fundingCurrency === "PKR" ? fundingAmountInUsd! - estimatedCosts : fundingAmount - estimatedCosts,
          currency: "USD",
        }
      : null;
  
  const sourceA = {
    label: "I-20 estimated total",
    value:
      estimatedCosts === null
        ? null
        : { amount: estimatedCosts, currency: estimatedCurrency },
  };
  
  const sourceB = {
    label: "Applicant-reported funding",
    value:
      fundingAmount === null
        ? null
        : {
            amount: fundingAmount,
            currency: fundingCurrency,
            convertedAmountUsd: fundingCurrency === "PKR" ? financial.convertedAmountUsd : undefined,
          },
  };

  let status: ComparisonStatus;
  let explanation: string;
  let availabilityReason: ComparisonAvailabilityReason | null = null;
  let unavailableSource: string | null = null;
  let recommendedAction: string | null;

  if (estimatedCosts === null || fundingAmount === null) {
    status = "not_available";
    availabilityReason = "missing_from_source";
    unavailableSource = [
      estimatedCosts === null ? "I-20" : null,
      fundingAmount === null ? "applicant-reported funding" : null,
    ]
      .filter(Boolean)
      .join(", ");
    explanation =
      estimatedCosts === null && fundingAmount === null
        ? "The I-20 estimated total and the applicant-reported funding amount were not both available."
        : estimatedCosts === null
          ? "The I-20 estimated total could not be read; the applicant's estimate cannot be compared to it."
          : "The applicant has not entered an available funding amount; no financial comparison was made.";
    recommendedAction =
      estimatedCosts === null
        ? "Review the I-20 financial section and confirm the estimated total."
        : "Enter the applicant-reported amount if known; keep it separate from supporting financial evidence.";
  } else if (!sameCurrency) {
    status = "not_comparable";
    availabilityReason = "not_comparable";
    explanation =
      fundingCurrency === "PKR" && !financial.convertedAmountUsd
        ? `The I-20 amount is in ${estimatedCurrency ?? "an unknown currency"} and the applicant-reported amount is in PKR. The PKR amount could not be converted to USD for comparison.`
        : `The I-20 amount is in ${estimatedCurrency ?? "an unknown currency"} and the applicant-reported amount is in ${fundingCurrency ?? "an unknown currency"}. No conversion was applied.`;
    recommendedAction =
      fundingCurrency === "PKR" && !financial.convertedAmountUsd
        ? "Please wait for the exchange rate to load, or refresh the exchange rate."
        : "Confirm the amounts use the same currency before interpreting their difference.";
  } else {
    status = "needs_review";
    const comparisonAmount = fundingCurrency === "PKR" ? fundingAmountInUsd! : fundingAmount;
    explanation =
      comparisonAmount >= estimatedCosts
        ? `The applicant-reported amount (${fundingCurrency === "PKR" ? `Rs ${fundingAmount} ≈ $${fundingAmountInUsd}` : `$${fundingAmount}`}) is at least the I-20 estimate. This is a self-reported figure, not verified financial evidence.`
        : `The applicant-reported amount (${fundingCurrency === "PKR" ? `Rs ${fundingAmount} ≈ $${fundingAmountInUsd}` : `$${fundingAmount}`}) is below the I-20 estimate. This is a self-reported figure, not verified financial evidence.`;
    recommendedAction =
      "Review the I-20 figures and any supporting financial evidence; the applicant-reported amount alone does not verify available funds.";
  }

  const comparison: ComparisonResult = {
    category: "financial",
    field: "Estimated costs and available funding",
    sourceA,
    sourceB,
    status,
    explanation,
    availabilityReason,
    unavailableSource,
    recommendedAction,
    reviewStatus: reviewStatus([estimatedTotalField]),
  };

  return {
    comparison,
    overview: {
      estimatedCosts: { amount: estimatedCosts, currency: estimatedCurrency },
      applicantReportedFunding: {
        amount: fundingAmount,
        currency: financial.currency,
        primaryFundingSource: financial.primaryFundingSource,
        sponsorRelationship: financial.sponsorRelationship || null,
        selfReported: true,
      },
      difference,
      supportingEvidenceStatus: "not_provided",
    },
  };
}

function buildNextSteps(
  comparisons: ComparisonResult[],
  documents: VerificationDocumentSummary[],
): string[] {
  const nextSteps = new Set<string>();
  const categoryActions: Partial<Record<ComparisonResult["category"], string>> = {
    identity:
      "Compare any identity differences against the passport and I-20 originals. Ask the designated school official about an I-20 correction if needed.",
    school:
      "Check school-name, address, or code differences against the official admission and I-20 documents.",
    program:
      "Confirm unclear program details and academic dates with the school's admissions or international student office.",
    sevis:
      "Check the SEVIS ID transcription against the I-20. The local format check does not verify a government record.",
    financial:
      "Keep supporting financial evidence available; the entered funding estimate is self-reported and was not verified.",
  };

  for (const comparison of comparisons) {
    if (
      comparison.status === "discrepancy" ||
      comparison.status === "needs_review" ||
      comparison.status === "not_comparable"
    ) {
      const action = categoryActions[comparison.category];
      if (action) nextSteps.add(action);
    } else if (comparison.availabilityReason === "unable_to_extract") {
      nextSteps.add(
        "Review unreadable fields on the original documents or provide clearer copies; extraction failure does not mean the information is absent.",
      );
    } else if (comparison.status === "not_available") {
      nextSteps.add(
        "Review the information marked unavailable and provide the missing document or value if it belongs in the comparison.",
      );
    }
  }

  if (documents.some((document) => document.status === "not_provided")) {
    nextSteps.add(
      "Add any missing document that is needed for a complete comparison.",
    );
  }
  if (nextSteps.size === 0) {
    nextSteps.add(
      "Keep the original documents together and review them before submitting any corrections.",
    );
  }

  return [...nextSteps];
}

export function generateVerificationReport(
  i20: I20SessionFields,
  passport: PassportSessionFields,
  admission: AdmissionSessionFields,
  financial: FinancialInformation,
): VerificationReport {
  const i20Provided = Object.keys(i20).length > 0;
  const passportProvided = Object.keys(passport).length > 0;
  const admissionProvided = Object.keys(admission).length > 0;
  const i20Label = "Form I-20";
  const passportLabel = "Passport";
  const admissionLabel = "Admission Letter";

  const i20Source = (aliases: string[]): SourceValue => {
    const field = fieldByAliases(i20, aliases);
    return {
      label: i20Label,
      value: valueOf(field),
      field,
      documentProvided: i20Provided,
    };
  };
  const passportSource = (field?: FieldReview): SourceValue => ({
    label: passportLabel,
    value: valueOf(field),
    field,
    documentProvided: passportProvided,
  });
  const admissionSource = (field?: FieldReview): SourceValue => ({
    label: admissionLabel,
    value: valueOf(field),
    field,
    documentProvided: admissionProvided,
  });

  const comparisons: ComparisonResult[] = [
    compareText(
      "identity",
      "Surname",
      i20Source(["student.surnamePrimaryName", "surnamePrimaryName"]),
      passportSource(passport.surname),
    ),
    compareText(
      "identity",
      "Given name",
      i20Source(["student.givenName", "givenName"]),
      passportSource(passport.givenNames),
    ),
    compareDate(
      "Date of birth",
      i20Source(["student.dateOfBirth", "dateOfBirth"]),
      passportSource(passport.dateOfBirth),
      "identity",
    ),
    compareText(
      "identity",
      "Country of citizenship / nationality",
      i20Source(["student.countryOfCitizenship", "countryOfCitizenship"]),
      passportSource(passport.nationality),
      normalizeCountry,
    ),
    compareText(
      "school",
      "School name",
      i20Source(["school.schoolName", "schoolName"]),
      admissionSource(admission.schoolName),
    ),
    compareText(
      "school",
      "School address",
      i20Source(["school.schoolAddress", "schoolAddress"]),
      admissionSource(admission.schoolAddress),
    ),
    compareText(
      "school",
      "School code",
      i20Source(["school.schoolCode", "schoolCode"]),
      admissionSource(admission.schoolCode),
    ),
    compareText(
      "program",
      "Education level",
      i20Source(["program.educationLevel", "educationLevel"]),
      admissionSource(admission.educationLevel),
    ),
    compareText(
      "program",
      "Major",
      i20Source(["program.major1", "major1"]),
      admissionSource(admission.major),
    ),
    compareDate(
      "Program start date",
      i20Source(["program.programStartDate", "programStartDate"]),
      admissionSource(admission.programStartDate),
    ),
    compareDate(
      "Program end date",
      i20Source(["program.programEndDate", "programEndDate"]),
      admissionSource(admission.programEndDate),
    ),
    compareDate(
      "Start of classes",
      i20Source(["program.startOfClasses", "startOfClasses"]),
      admissionSource(admission.startOfClasses),
    ),
  ];

  const sevisField = fieldByAliases(i20, ["sevisId"]);
  const sevisId = valueOf(sevisField);
  const sevisDocumentProvided = i20Provided;
  if (sevisId == null) {
    const unableToExtract = sevisField?.status === "unable_to_extract";
    comparisons.push({
      category: "sevis",
      field: "SEVIS ID format",
      sourceA: { label: i20Label, value: null },
      sourceB: { label: "Local format check", value: "Not run" },
      status: "not_available",
      explanation: unableToExtract
        ? "The SEVIS ID could not be read from the I-20. It may still appear in the document."
        : sevisDocumentProvided
          ? "The SEVIS ID was not found on the I-20, so a local format check could not be run."
          : "No I-20 was provided, so a local SEVIS ID format check could not be run.",
      availabilityReason: unableToExtract
        ? "unable_to_extract"
        : "missing_from_source",
      unavailableSource: i20Label,
      reviewStatus: reviewStatus([sevisField]),
      recommendedAction: unableToExtract
        ? "Check the ID on the original I-20 or provide a clearer copy."
        : "Review the I-20 for the SEVIS ID. No official SEVIS record was checked.",
    });
  } else {
    const valid = typeof sevisId === "string" && /^N\d{10}$/.test(sevisId);
    comparisons.push({
      category: "sevis",
      field: "SEVIS ID format",
      sourceA: { label: i20Label, value: sevisId },
      sourceB: {
        label: "Local format check",
        value: valid ? "Matches N followed by 10 digits" : "Does not match expected format",
      },
      status: valid ? "match" : "needs_review",
      explanation: valid
        ? "The SEVIS ID matches the expected format. This is a local format check and does not verify the record with the U.S. government."
        : "The SEVIS ID does not match the expected local format. This check does not verify the record with the U.S. government.",
      reviewStatus: reviewStatus([sevisField]),
      recommendedAction: valid
        ? null
        : "Check the ID against the original I-20. Do not treat this local format check as official SEVIS verification.",
    });
  }

  const estimatedTotalField = fieldByAliases(i20, [
    "financials.estimatedCostsTotal",
    "estimatedCostsTotal",
  ]);
  const financialResult = financialComparison(estimatedTotalField, financial);
  comparisons.push(financialResult.comparison);

  const discrepancies = comparisons.filter(
    (comparison) => comparison.status === "discrepancy",
  );
  const missingInformation = comparisons
    .filter((comparison) => comparison.status === "not_available")
    .map((comparison) => comparison.field);
  const unresolved = comparisons.some(
    (comparison) =>
      comparison.status === "needs_review" ||
      comparison.status === "not_comparable",
  );

  let overallOutcome: VerificationReport["overallOutcome"];
  if (discrepancies.length > 0) {
    overallOutcome = "discrepancies_found";
  } else if (unresolved) {
    overallOutcome = "review_required";
  } else if (
    comparisons.length === 0 ||
    comparisons.some(
      (comparison) => comparison.status === "not_available",
    )
  ) {
    overallOutcome = "incomplete";
  } else if (comparisons.some((comparison) => comparison.status === "match")) {
    overallOutcome = "completed_with_no_detected_discrepancies";
  } else {
    overallOutcome = "incomplete";
  }

  const documents = [
    documentSummary("i20", "Form I-20", i20),
    documentSummary("passport", "Passport", passport),
    documentSummary("admission_letter", "Admission Letter", admission),
  ];

  const summary =
    overallOutcome === "completed_with_no_detected_discrepancies"
      ? "No discrepancies were detected among the values that could be compared. This does not authenticate the documents or verify official records."
      : overallOutcome === "discrepancies_found"
        ? "Some values differ across the documents provided. Review the affected categories and compare the original documents."
        : overallOutcome === "review_required"
          ? "Some values need manual review or could not be reliably compared."
          : "There is not enough comparable information to complete all checks.";

  return {
    schemaVersion: 2,
    overallOutcome,
    summary,
    comparisons,
    documents,
    financialOverview: financialResult.overview,
    missingInformation,
    discrepancies,
    recommendedNextSteps: buildNextSteps(comparisons, documents),
    disclaimer:
      "This report is intended to help identify potential inconsistencies and missing information across the documents provided. It does not authenticate documents, verify official SEVIS records, determine visa eligibility, or guarantee visa approval. Review original documents and confirm corrections with the relevant institution or appropriate authority.",
    generatedAt: new Date().toISOString(),
  };
}
