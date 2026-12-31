import { mergeI20AiFields, parseI20 } from "@/lib/document-ocr/i20Extraction";
import { parsePassportText } from "@/lib/document-ocr/passportExtraction";

describe("document verification extraction field scope", () => {
  it("returns only the selected I-20 sections and financial fields", () => {
    const { extracted } = parseI20([], "");

    expect(Object.keys(extracted)).toEqual([
      "sevisId",
      "student",
      "school",
      "program",
      "financials",
    ]);
    expect(Object.keys(extracted.student)).toEqual([
      "surnamePrimaryName",
      "givenName",
      "countryOfBirth",
      "countryOfCitizenship",
      "dateOfBirth",
    ]);
    expect(Object.keys(extracted.school)).toEqual([
      "schoolName",
      "schoolAddress",
      "schoolCode",
      "schoolApprovalDate",
    ]);
    expect(Object.keys(extracted.program)).toEqual([
      "educationLevel",
      "major1",
      "startOfClasses",
      "programStartDate",
      "programEndDate",
    ]);
    expect(Object.keys(extracted.financials)).toEqual([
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
    ]);
  });

  it("returns the structured passport extraction fields", () => {
    const { extracted } = parsePassportText("", []);

    expect(Object.keys(extracted)).toEqual([
      "passportType",
      "issuingCountryCode",
      "surname",
      "givenNames",
      "nationality",
      "dateOfBirth",
      "placeOfBirth",
      "sex",
      "dateOfIssue",
      "dateOfExpiry",
      "issuingAuthority",
      "cnicNumber",
      "documentNumber",
      "mrz",
      "visualText",
      "mrzCheckDigits",
    ]);
  });

  it("only merges valid AI I-20 values into missing deterministic fields", () => {
    const { extracted } = parseI20([], "");
    const merged = mergeI20AiFields(extracted, {
      sevisId: "N1234567890",
      student: {
        surnamePrimaryName: "ALI",
        givenName: "HAMMAD",
        countryOfBirth: null,
        countryOfCitizenship: "Pakistan",
        dateOfBirth: null,
      },
      school: {
        schoolName: "Example University",
        schoolAddress: null,
        schoolCode: "SEA214F",
      },
      program: {
        educationLevel: "Bachelor",
        major1: "Computer Science",
        programStartDate: null,
        programEndDate: null,
      },
      financials: {
        tuitionAndFees: null,
        livingExpenses: null,
        dependentExpenses: null,
        otherExpenses: null,
        estimatedCostsTotal: null,
      },
    });

    expect(merged.sevisId).toEqual({
      value: "N1234567890",
      status: "needs_review",
    });
    expect(merged.student.surnamePrimaryName.status).toBe("needs_review");
    expect(merged.student.countryOfBirth.status).toBe("missing");
  });
});
