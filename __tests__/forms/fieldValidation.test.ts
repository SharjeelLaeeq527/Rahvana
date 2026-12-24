import {
  getDateBounds,
  getFieldRule,
  getTodayIsoDate,
  sanitizeFieldInput,
  validateFieldValue,
} from "@/lib/forms/fieldValidation";

const text = (key: string) => ({ key, type: "text" });
const date = (key: string, label?: string) => ({ key, type: "date", label });

describe("Smart Form Filler field validation", () => {
  it("requires exactly 9 digits for the A-Number across all form keys", () => {
    expect(validateFieldValue(text("a_number"), "12345678")).toMatch(/exactly 9 digits/);
    expect(validateFieldValue(text("a_number"), "012345678")).toBeNull();
    expect(validateFieldValue(text("alienNumber"), "1234567890")).toMatch(/exactly 9/);
    expect(validateFieldValue(text("pt1_l1_AlienNumber_value"), "12345678")).toMatch(/exactly 9/);
    expect(validateFieldValue(text("p1_alien_number"), "123456789")).toBeNull();
    expect(validateFieldValue(text("pt5_imm4ANum"), "12345678")).toMatch(/exactly 9/);
    expect(validateFieldValue(text("S03-Q002"), "12345678")).toMatch(/exactly 9/);
    expect(sanitizeFieldInput(text("pt1_l8_AlienNumber_value"), "A123-456-7890")).toBe("123456789");
    expect(getFieldRule(text("p1_visa_number"))).toBeNull();
  });

  it("requires exactly 12 digits for the USCIS Online Account Number across all form keys", () => {
    expect(validateFieldValue(text("uscis_account"), "12345678901")).toMatch(/exactly 12/);
    expect(validateFieldValue(text("uscisOnlineNumber"), "123456789012")).toBeNull();
    expect(validateFieldValue(text("pt1_l2_AcctIdentifier_value"), "12345678901")).toMatch(/exactly 12/);
    expect(validateFieldValue(text("p1_uscis_account_number"), "123456789012")).toBeNull();
    expect(validateFieldValue(text("pt5_imm4UscisNum"), "12345678901")).toMatch(/exactly 12/);
    expect(getFieldRule(text("pt10_lUSCIS_Remarks"))).toBeNull();
  });

  it("requires exactly 9 digits for the SSN across all form keys and keeps only digits while typing", () => {
    expect(validateFieldValue(text("ssn"), "12345678")).toMatch(/exactly 9/);
    expect(validateFieldValue(text("ssn"), "123456789")).toBeNull();
    expect(validateFieldValue(text("pt1_l3_SSN_value"), "12345678")).toMatch(/exactly 9/);
    expect(validateFieldValue(text("p1_ssn_number"), "123456789")).toBeNull();
    expect(validateFieldValue(text("sponsor_ssn"), "12345678")).toMatch(/exactly 9/);
    expect(validateFieldValue(text("pt3_l10_SSN"), "123456789")).toBeNull();
    expect(sanitizeFieldInput(text("pt2_l5_SSN"), "123-45-6789xyz0")).toBe("123456789");
    expect(getFieldRule(text("pt8_l2_InterpretersBusinessName"))).toBeNull();
  });

  it("checks the certificate number", () => {
    expect(validateFieldValue(text("certificate_number"), "12345")).not.toBeNull();
    expect(validateFieldValue(text("certificate_number"), "A1234567")).toBeNull();
    expect(sanitizeFieldInput(text("certificate_number"), "a 123-4567")).toBe("A1234567");
  });

  it("checks U.S. and international phone numbers across all form keys", () => {
    expect(validateFieldValue(text("petitioner_daytimePhone"), "202555012")).not.toBeNull();
    expect(validateFieldValue(text("petitioner_daytimePhone"), "(202) 555-0123")).toBeNull();
    expect(validateFieldValue(text("cc_holder_phone"), "2025550123")).toBeNull();
    expect(validateFieldValue(text("p10_daytime_phone"), "12345")).not.toBeNull();
    expect(validateFieldValue(text("daytimePhone"), "923001234567")).toBeNull();
    expect(validateFieldValue(text("S01-Q019"), "+92 300 1234567")).toBeNull();
    expect(validateFieldValue(text("mobilePhone"), "12345")).not.toBeNull();
    expect(validateFieldValue(text("mobilePhone"), "92300abc")).not.toBeNull();
    expect(getFieldRule(text("S01-Q022"))).toBeNull();
    expect(getFieldRule({ key: "pt7_l5_DaytimeTelephoneNumber", type: "text", label: "Interpreter's last name?" })).toBeNull();
  });

  it("checks the passport and I-94 numbers across all form keys", () => {
    expect(validateFieldValue(text("beneficiary_passportNumber"), "AB1234567")).toBeNull();
    expect(validateFieldValue(text("S01-Q012"), "P1234567")).toBeNull();
    expect(validateFieldValue(text("p1_passport_number"), "AB12")).not.toBeNull();
    expect(validateFieldValue(text("pt2_l38e_Passport"), "AB12")).not.toBeNull();
    expect(validateFieldValue(text("p1_i94_number"), "123456789A1")).toBeNull();
    expect(validateFieldValue(text("beneficiary_i94Number"), "12345")).toMatch(/11 letters and numbers/);
    expect(sanitizeFieldInput(text("pt2_l38b_ArrivalDeparture"), "123-456 789a1x")).toBe("123456789A1");
    expect(getFieldRule(text("p1_passport_country"))).toBeNull();
    expect(getFieldRule(text("p1_i94_status"))).toBeNull();
  });

  it("checks dates of birth across all form key and label conventions", () => {
    expect(validateFieldValue(date("date_of_birth"), "1990-05-14")).toBeNull();
    expect(validateFieldValue(date("dateOfBirth"), "20201-01-01")).toMatch(/4-digit year/);
    expect(validateFieldValue(date("dateOfBirth"), "1850-01-01")).toMatch(/1900/);
    expect(validateFieldValue(date("beneficiary_p1_dateOfBirth"), "2999-01-01")).toMatch(/future/);
    expect(validateFieldValue(date("pt5_imm4DOB"), "2999-01-01")).toMatch(/future/);
    expect(validateFieldValue(date("pt3_l1_DateofBirth1"), "2999-01-01")).toMatch(/future/);
    expect(validateFieldValue(date("S01-Q006", "When were you born?"), "2999-01-01")).toMatch(/future/);
    expect(validateFieldValue(date("employment_end_date"), "2999-01-01")).toBeNull();
    expect(
      validateFieldValue(date("pt1_l11_DateofBirth", "Date From (Physical Address 2)"), "2999-01-01")
    ).toBeNull();

    const dobBounds = getDateBounds(date("S01-Q006", "When were you born?"));
    expect(dobBounds).toEqual({ min: "1900-01-01", max: getTodayIsoDate() });
    expect(getDateBounds(date("employment_end_date"))).toEqual({});
  });

  it("checks email addresses across all form keys", () => {
    expect(validateFieldValue(text("petitioner_email"), "user@example.com")).toBeNull();
    expect(validateFieldValue(text("cc_holder_email"), "invalid-email")).toMatch(/valid email/);
    expect(validateFieldValue(text("pt5_l3_Email"), "a@b.c")).toMatch(/valid email/);
    expect(validateFieldValue(text("S01-Q023"), "applicant@mail.com")).toBeNull();
    expect(getFieldRule(text("S01-Q024"))).toBeNull();
  });

  it("checks U.S. ZIP codes while leaving foreign/postal codes flexible", () => {
    expect(validateFieldValue(text("current_zip"), "12345")).toBeNull();
    expect(validateFieldValue(text("cc_holder_zip"), "12345-6789")).toBeNull();
    expect(validateFieldValue(text("pt1_l8_ZipCode"), "1234")).toMatch(/ZIP code/);
    expect(validateFieldValue(text("p1_phys_zip"), "ABCDE")).toMatch(/ZIP code/);
    expect(getFieldRule(text("p4_emp2_foreign_zip"))).toBeNull();
    expect(
      getFieldRule({ key: "p3_emp3_zip", type: "text", label: "What is the ZIP code or postal code?" })
    ).toBeNull();
  });

  it("checks payment fields on G-1450 and G-1650", () => {
    expect(validateFieldValue(text("cc_number_1"), "4111")).toBeNull();
    expect(validateFieldValue(text("cc_number_1"), "411")).toMatch(/exactly 4/);
    expect(validateFieldValue(text("cc_number_4"), "123")).toBeNull();
    expect(validateFieldValue(text("cc_cvv"), "1234")).toBeNull();
    expect(validateFieldValue(text("cc_cvv"), "12")).toMatch(/3 or 4/);
    expect(validateFieldValue(text("cc_expiration_date"), "01/2020")).toMatch(/past/);
    expect(validateFieldValue(text("cc_expiration_date"), "12/2099")).toBeNull();
    expect(validateFieldValue(text("routing_number"), "123456789")).toBeNull();
    expect(validateFieldValue(text("routing_number"), "12345")).toMatch(/exactly 9/);
    expect(validateFieldValue(text("account_number"), "12345678")).toBeNull();
    expect(validateFieldValue(text("authorized_payment_amount"), "675.00")).toBeNull();
    expect(validateFieldValue(text("authorized_payment_amount"), "0")).toMatch(/greater than 0/);
  });

  it("disallows future dates on past-only dates while allowing expiration dates", () => {
    expect(validateFieldValue(date("pt6_l6_dateofsignature", "Today's date?"), "2999-01-01")).toMatch(/future/);
    expect(validateFieldValue(date("pt1_l10a_DateFrom", "When did you move?"), "2999-01-01")).toMatch(/future/);
    expect(validateFieldValue(date("S01-Q014", "When was your passport issued?"), "2999-01-01")).toMatch(/future/);
    expect(validateFieldValue(date("p1_passport_exp_date", "Expiration Date"), "2030-01-01")).toBeNull();
    expect(getDateBounds(date("pt6_l6_dateofsignature", "Today's date?"))).toEqual({ max: getTodayIsoDate() });
    expect(getDateBounds(date("p1_passport_exp_date", "Expiration Date"))).toEqual({});
  });

  it("checks tax years and income/asset currency amounts", () => {
    expect(validateFieldValue(text("tax_year_1"), "2024")).toBeNull();
    expect(validateFieldValue(text("pt4_l2a_TaxYear"), "1899")).toMatch(/1900/);
    expect(validateFieldValue(text("pt5_l6a_TaxYear"), "2999")).toMatch(/tax year/);
    expect(validateFieldValue(text("emp_current_annual_income"), "$65,000.00")).toBeNull();
    expect(validateFieldValue(text("pt3_income"), "0")).toBeNull();
    expect(validateFieldValue(text("asset_sponsor_balance"), "-500")).toMatch(/non-negative/);
    expect(validateFieldValue(text("p9_cash_benefit_row1_amount"), "abc")).toMatch(/dollar amount/);
    expect(getFieldRule(text("hh_income1_name"))).toBeNull();
  });

  it("never flags an empty value or an unrelated field", () => {
    expect(validateFieldValue(text("ssn"), "")).toBeNull();
    expect(getFieldRule(text("first_name"))).toBeNull();
  });
});
