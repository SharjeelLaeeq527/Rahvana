import {
  restrictFinancialInformation,
  restrictOriginalExtraction,
  restrictReviewFields,
} from "@/lib/i20-verification/field-scope";

describe("verification field scope", () => {
  it("removes unrequested extraction and review fields before persistence", () => {
    expect(
      restrictOriginalExtraction(
        {
          student: {
            surnamePrimaryName: { value: "Ali", status: "extracted" },
            cityOfBirth: { value: "Lahore", status: "extracted" },
          },
          attestation: { student: { value: "ignored" } },
          sevisIdValidation: { isValidFormat: true },
        },
        "i20",
      ),
    ).toEqual({
      student: {
        surnamePrimaryName: { value: "Ali", status: "extracted" },
      },
    });

    expect(
      restrictReviewFields(
        {
          surname: { value: "Ali" },
          dateOfExpiry: { value: "2030-01-01" },
        },
        "passport",
      ),
    ).toEqual({
      surname: { value: "Ali" },
      dateOfExpiry: { value: "2030-01-01" },
    });
  });

  it("normalizes saved funding and preserves PKR conversion metadata", () => {
    expect(
      restrictFinancialInformation({
        primaryFundingSource: "family",
        availableFundingAmount: 12000,
        currency: "PKR",
        sponsorRelationship: "Mother",
        additionalSources: [{ source: "loan", amount: 5000 }],
      }),
    ).toEqual({
      primaryFundingSource: "parents_family",
      availableFundingAmount: 12000,
      currency: "PKR",
      sponsorRelationship: "Mother",
      convertedAmountUsd: null,
      exchangeRatePkrPerUsd: null,
      exchangeEffectiveAt: null,
      exchangeProvider: null,
    });
  });
});
