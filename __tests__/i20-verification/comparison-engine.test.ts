import { generateVerificationReport } from "@/lib/i20-verification/comparison-engine";
import type {
  FieldReview,
  FinancialInformation,
  I20SessionFields,
  PassportSessionFields,
  AdmissionSessionFields,
} from "@/lib/i20-verification/types";

function field(value: unknown, status: FieldReview["status"] = "extracted"): FieldReview {
  return {
    value,
    originalValue: value,
    status,
  };
}

const financial: FinancialInformation = {
  primaryFundingSource: "personal_savings",
  availableFundingAmount: 50000,
  currency: "USD",
  sponsorRelationship: "",
};

describe("I-20 verification comparison engine", () => {
  it("reports matching identity and school values", () => {
    const i20: I20SessionFields = {
      sevisId: field("N1234567890"),
      "student.surnamePrimaryName": field("ALI"),
      "student.givenName": field("HAMMAD"),
      "student.countryOfCitizenship": field("Pakistan"),
      "student.dateOfBirth": field({ raw: "14 JUL 2004", iso: "2004-07-14" }),
      "school.schoolName": field("Example University"),
      "school.schoolAddress": field("123 Main Street"),
      "school.schoolCode": field("SEA214F"),
      "program.educationLevel": field("Bachelor"),
      "program.major1": field("Computer Science"),
      "program.programStartDate": field({ raw: "August 2026", iso: "2026-08-01" }),
      "program.programEndDate": field({ raw: "May 2030", iso: "2030-05-01" }),
      "program.startOfClasses": field({ raw: "August 24 2026", iso: "2026-08-24" }),
      "financials.estimatedCostsTotal": field({ raw: "$40,000", value: 40000, currency: "USD" }),
    };
    const passport: PassportSessionFields = {
      surname: field("Ali"),
      givenNames: field("Hammad"),
      nationality: field("Pakistani"),
      dateOfBirth: field({ raw: "14 JUL 2004", iso: "2004-07-14" }),
    };
    const admission: AdmissionSessionFields = {
      schoolName: field("Example University"),
      schoolAddress: field("123 Main Street"),
      schoolCode: field("SEA214F"),
      educationLevel: field("Bachelor"),
      major: field("Computer Science"),
      programStartDate: field({ original: "August 2026", normalized: "2026-08-01" }),
      programEndDate: field({ original: "May 2030", normalized: "2030-05-01" }),
      startOfClasses: field({ original: "August 24 2026", normalized: "2026-08-24" }),
    };

    const report = generateVerificationReport(i20, passport, admission, financial);
    expect(report.overallOutcome).toBe("review_required");
    expect(report.discrepancies).toHaveLength(0);
    expect(
      report.comparisons.find(
        (item) => item.field === "Country of citizenship / nationality",
      )?.status,
    ).toBe("match");
  });

  it("matches identical dates when one source uses a numeric date format", () => {
    const report = generateVerificationReport(
      {
        "program.startOfClasses": field({
          raw: "2023-05-19",
          iso: "2023-05-19",
        }),
      },
      {},
      {
        startOfClasses: field({
          original: "05/19/2023",
          normalized: null,
        }),
      },
      financial,
    );
    const startDate = report.comparisons.find(
      (item) => item.field === "Start of classes",
    );

    expect(startDate?.status).toBe("match");
    expect(startDate?.sourceA.value).toBe("2023-05-19");
    expect(startDate?.sourceB.value).toBe("2023-05-19");
  });

  it("still reports a discrepancy when normalized calendar dates differ", () => {
    const report = generateVerificationReport(
      {
        "program.startOfClasses": field({
          raw: "2023-05-19",
          iso: "2023-05-19",
        }),
      },
      {},
      {
        startOfClasses: field({
          original: "05/20/2023",
          normalized: null,
        }),
      },
      financial,
    );
    const startDate = report.comparisons.find(
      (item) => item.field === "Start of classes",
    );

    expect(startDate?.status).toBe("discrepancy");
  });

  it("does not classify unavailable admission fields as discrepancies", () => {
    const i20: I20SessionFields = {
      "student.surnamePrimaryName": field("ALI"),
      "school.schoolName": field("Example University"),
    };
    const passport: PassportSessionFields = {
      surname: field("ALI"),
    };
    const admission: AdmissionSessionFields = {
      schoolCode: field(null, "missing"),
    };

    const report = generateVerificationReport(i20, passport, admission, financial);
    expect(report.discrepancies).toHaveLength(0);
    expect(report.missingInformation.length).toBeGreaterThan(0);
  });

  it("reports genuine surname discrepancies", () => {
    const i20: I20SessionFields = {
      "student.surnamePrimaryName": field("KHAN"),
    };
    const passport: PassportSessionFields = {
      surname: field("ALVI"),
    };
    const report = generateVerificationReport(i20, passport, {}, financial);

    const surname = report.comparisons.find((item) => item.field === "Surname");
    expect(surname?.status).toBe("discrepancy");
  });

  it("keeps applicant-reported funding marked for review even when it covers costs", () => {
    const i20: I20SessionFields = {
      "financials.estimatedCostsTotal": field({
        raw: "$40,000",
        value: 40000,
        currency: "USD",
      }),
    };

    const report = generateVerificationReport(i20, {}, {}, financial);
    const funding = report.comparisons.find(
      (item) => item.field === "Estimated costs and available funding",
    );

    expect(funding?.status).toBe("needs_review");
    expect(funding?.explanation).toContain("not verified financial evidence");
  });

  it("does not call an unnormalized admission term a date discrepancy", () => {
    const i20: I20SessionFields = {
      "program.programStartDate": field({
        raw: "August 2006",
        iso: "2006-08-01",
      }),
    };
    const admission: AdmissionSessionFields = {
      programStartDate: field({
        original: "Fall 2006",
        normalized: null,
      }),
    };

    const report = generateVerificationReport(i20, {}, admission, financial);
    const startDate = report.comparisons.find(
      (item) => item.field === "Program start date",
    );

    expect(startDate?.status).toBe("not_comparable");
    expect(report.discrepancies).not.toContain(startDate);
  });

  it("keeps a value visible when its counterpart is missing", () => {
    const report = generateVerificationReport(
      { "student.surnamePrimaryName": field("ALI") },
      {},
      {},
      financial,
    );
    const surname = report.comparisons.find((item) => item.field === "Surname");

    expect(surname?.status).toBe("not_available");
    expect(surname?.sourceA.value).toBe("ALI");
    expect(surname?.sourceB.value).toBeNull();
    expect(surname?.explanation).toContain("ALI");
    expect(surname?.availabilityReason).toBe("missing_from_source");
  });

  it("distinguishes an extraction failure from a value missing in the document", () => {
    const report = generateVerificationReport(
      { "student.surnamePrimaryName": field("ALI") },
      { surname: field(null, "unable_to_extract") },
      {},
      financial,
    );
    const surname = report.comparisons.find((item) => item.field === "Surname");

    expect(surname?.status).toBe("not_available");
    expect(surname?.availabilityReason).toBe("unable_to_extract");
    expect(surname?.explanation).toContain("could not be read");
    expect(surname?.explanation).not.toContain("differs");
  });

  it("treats SEVIS format validation as local and flags invalid formats for review", () => {
    const valid = generateVerificationReport(
      { sevisId: field("N1234567890") },
      {},
      {},
      financial,
    );
    const validCheck = valid.comparisons.find(
      (item) => item.category === "sevis",
    );
    expect(validCheck?.status).toBe("match");
    expect(validCheck?.explanation).toContain("does not verify the record");

    const invalid = generateVerificationReport(
      { sevisId: field("12345") },
      {},
      {},
      financial,
    );
    expect(
      invalid.comparisons.find((item) => item.category === "sevis")?.status,
    ).toBe("needs_review");
  });

  it("compares the latest corrected value and marks its review state separately", () => {
    const report = generateVerificationReport(
      {
        "student.givenName": {
          ...field("Hammad", "user_corrected"),
          originalValue: "Hmad",
        },
      },
      { givenNames: field("Hammad", "user_confirmed") },
      {},
      financial,
    );
    const givenName = report.comparisons.find(
      (item) => item.field === "Given name",
    );

    expect(givenName?.sourceA.value).toBe("Hammad");
    expect(givenName?.status).toBe("match");
    expect(givenName?.reviewStatus).toBe("reviewed");
  });

  it("does not calculate a funding difference across currencies", () => {
    const report = generateVerificationReport(
      {
        "financials.estimatedCostsTotal": field({
          raw: "€40,000",
          value: 40000,
          currency: "EUR",
        }),
      },
      {},
      {},
      financial,
    );

    expect(
      report.comparisons.find(
        (item) => item.field === "Estimated costs and available funding",
      )?.status,
    ).toBe("not_comparable");
    expect(report.financialOverview?.difference).toBeNull();
  });
});
