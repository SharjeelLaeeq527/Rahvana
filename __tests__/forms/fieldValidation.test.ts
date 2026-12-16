import { getFieldRule, sanitizeFieldInput, validateFieldValue } from "@/lib/forms/fieldValidation";

const text = (key: string) => ({ key, type: "text" });
const date = (key: string) => ({ key, type: "date" });

describe("Smart Form Filler field validation", () => {
  it("requires exactly 9 digits for the A-Number", () => {
    expect(validateFieldValue(text("a_number"), "12345678")).toMatch(/exactly 9 digits/);
    expect(validateFieldValue(text("a_number"), "012345678")).toBeNull();
    expect(validateFieldValue(text("alienNumber"), "1234567890")).toMatch(/exactly 9/);
  });

  it("requires exactly 12 digits for the USCIS Online Account Number", () => {
    expect(validateFieldValue(text("uscis_account"), "12345678901")).toMatch(/exactly 12/);
    expect(validateFieldValue(text("uscisOnlineNumber"), "123456789012")).toBeNull();
  });

  it("requires exactly 9 digits for the SSN and keeps only digits while typing", () => {
    expect(validateFieldValue(text("ssn"), "12345678")).toMatch(/exactly 9/);
    expect(validateFieldValue(text("ssn"), "123456789")).toBeNull();
    expect(sanitizeFieldInput(text("ssn"), "123-45-6789xyz0")).toBe("123456789");
  });

  it("checks the certificate number", () => {
    expect(validateFieldValue(text("certificate_number"), "12345")).not.toBeNull();
    expect(validateFieldValue(text("certificate_number"), "A1234567")).toBeNull();
    expect(sanitizeFieldInput(text("certificate_number"), "a 123-4567")).toBe("A1234567");
  });

  it("checks U.S. and international phone numbers", () => {
    expect(validateFieldValue(text("petitioner_daytimePhone"), "202555012")).not.toBeNull();
    expect(validateFieldValue(text("petitioner_daytimePhone"), "(202) 555-0123")).toBeNull();
    expect(validateFieldValue(text("daytimePhone"), "923001234567")).toBeNull();
    expect(validateFieldValue(text("mobilePhone"), "12345")).not.toBeNull();
    expect(validateFieldValue(text("mobilePhone"), "92300abc")).not.toBeNull();
  });

  it("checks the passport number", () => {
    expect(validateFieldValue(text("beneficiary_passportNumber"), "AB1234567")).toBeNull();
    expect(validateFieldValue(text("beneficiary_passportNumber"), "AB12")).not.toBeNull();
  });

  it("checks dates of birth", () => {
    expect(validateFieldValue(date("date_of_birth"), "1990-05-14")).toBeNull();
    expect(validateFieldValue(date("dateOfBirth"), "20201-01-01")).toMatch(/4-digit year/);
    expect(validateFieldValue(date("dateOfBirth"), "1850-01-01")).toMatch(/1900/);
    expect(validateFieldValue(date("beneficiary_p1_dateOfBirth"), "2999-01-01")).toMatch(/future/);
    expect(validateFieldValue(date("employment_end_date"), "2999-01-01")).toBeNull();
  });

  it("never flags an empty value or an unrelated field", () => {
    expect(validateFieldValue(text("ssn"), "")).toBeNull();
    expect(getFieldRule(text("first_name"))).toBeNull();
  });
});
