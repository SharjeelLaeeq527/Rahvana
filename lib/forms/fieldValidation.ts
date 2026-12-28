/**
 * Format rules for Smart Form Filler fields (USCIS / DOS forms).
 *
 * Lengths come from the official PDF field sizes, e.g. on Form I-130 the
 * A-Number and SSN boxes hold 9 digits, the USCIS Online Account Number 12,
 * the petitioner / interpreter / preparer phone 10 (U.S. number) and the
 * beneficiary phone up to 15 (international number). A field with no rule
 * here is not validated.
 *
 * Pure and UI-free: FormStep shows the message, MultiStepForm blocks Next.
 */

export type FieldRule = {
  /** Keep only digits while typing. */
  digitsOnly?: boolean;
  /** Keep only letters and digits while typing (upper-cased). */
  alphanumericOnly?: boolean;
  /** Longest value the input accepts. */
  maxLength?: number;
  /** Mobile keyboard hint. */
  inputMode?: "numeric" | "tel" | "text" | "email" | "decimal";
  /** Returns an error message for a non-empty value, or null when it is valid. */
  validate: (value: string) => string | null;
};

type RuleField = { key: string; type: string; label?: string; originalLabel?: string };

const digitCount = (v: string) => v.replace(/\D/g, "").length;

const exactDigits = (n: number, name: string, extra = ""): FieldRule => ({
  digitsOnly: true,
  maxLength: n,
  inputMode: "numeric",
  validate: (v) =>
    /^\d+$/.test(v) && v.length === n ? null : `${name} must be exactly ${n} digits.${extra}`,
});

const A_NUMBER = exactDigits(
  9,
  "The A-Number",
  " If yours has 7 or 8 digits, add zeros at the start (for example 012345678)."
);
const USCIS_ACCOUNT = exactDigits(12, "The USCIS Online Account Number");
const SSN = exactDigits(9, "The Social Security Number");

const US_PHONE: FieldRule = {
  maxLength: 14,
  inputMode: "tel",
  validate: (v) =>
    /^[\d\s()+-]+$/.test(v) && digitCount(v) === 10
      ? null
      : "Enter a 10-digit U.S. phone number, area code first (for example 2025550123).",
};

const INTL_PHONE: FieldRule = {
  maxLength: 15,
  inputMode: "tel",
  validate: (v) => {
    const n = digitCount(v);
    return /^\+?[\d\s()-]+$/.test(v) && n >= 7 && n <= 15
      ? null
      : "Enter a phone number of 7 to 15 digits with the country code (for example 923001234567).";
  },
};

const PASSPORT: FieldRule = {
  alphanumericOnly: true,
  maxLength: 12,
  validate: (v) =>
    /^[A-Z0-9]{6,12}$/i.test(v)
      ? null
      : "A passport number has 6 to 12 letters and numbers, with no spaces (for example AB1234567).",
};

const I94_NUMBER: FieldRule = {
  alphanumericOnly: true,
  maxLength: 11,
  validate: (v) =>
    /^[A-Z0-9]{11}$/i.test(v)
      ? null
      : "An I-94 number is 11 letters and numbers, with no spaces (for example 123456789A1).",
};

const EMAIL: FieldRule = {
  inputMode: "email",
  validate: (v) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)
      ? null
      : "Enter a valid email address (for example name@example.com).",
};

const US_ZIP: FieldRule = {
  maxLength: 10,
  validate: (v) =>
    /^\d{5}(-\d{4})?$/.test(v)
      ? null
      : "Enter a 5-digit U.S. ZIP code (or 9-digit ZIP+4 like 12345-6789).",
};

const CC_SEGMENT = exactDigits(4, "Each card number group");
const CC_LAST_SEGMENT: FieldRule = {
  digitsOnly: true,
  maxLength: 4,
  inputMode: "numeric",
  validate: (v) =>
    /^\d{3,4}$/.test(v) ? null : "Enter the final 3 or 4 digits of the card number.",
};
const CC_CVV: FieldRule = {
  digitsOnly: true,
  maxLength: 4,
  inputMode: "numeric",
  validate: (v) => (/^\d{3,4}$/.test(v) ? null : "CVV must be 3 or 4 digits."),
};
const CC_EXPIRY: FieldRule = {
  maxLength: 7,
  inputMode: "numeric",
  validate: (v) => {
    const m = /^(0[1-9]|1[0-2])\/(\d{4})$/.exec(v);
    if (!m) return "Enter expiration date as MM/YYYY (for example 08/2028).";
    const now = new Date();
    const expYear = Number(m[2]);
    const expMonth = Number(m[1]);
    if (expYear < now.getFullYear() || (expYear === now.getFullYear() && expMonth < now.getMonth() + 1)) {
      return "The credit card expiration date cannot be in the past.";
    }
    return null;
  },
};
const ROUTING_NUMBER = exactDigits(9, "The ABA Routing Number");
const BANK_ACCOUNT: FieldRule = {
  digitsOnly: true,
  maxLength: 17,
  inputMode: "numeric",
  validate: (v) =>
    /^\d{4,17}$/.test(v) ? null : "Bank account number must be 4 to 17 digits.",
};
const PAYMENT_AMOUNT: FieldRule = {
  inputMode: "decimal",
  validate: (v) => {
    const cleaned = v.replace(/[$,\s]/g, "");
    const num = Number(cleaned);
    return /^\d+(?:\.\d{1,2})?$/.test(cleaned) && num > 0
      ? null
      : "Enter a valid payment amount greater than 0 (for example 675.00).";
  },
};

const TAX_YEAR: FieldRule = {
  digitsOnly: true,
  maxLength: 4,
  inputMode: "numeric",
  validate: (v) => {
    const year = Number(v);
    const maxYear = new Date().getFullYear();
    return /^\d{4}$/.test(v) && year >= 1900 && year <= maxYear
      ? null
      : `Enter a 4-digit tax year between 1900 and ${maxYear}.`;
  },
};

const CURRENCY_AMOUNT: FieldRule = {
  inputMode: "decimal",
  validate: (v) => {
    const cleaned = v.replace(/[$,\s]/g, "");
    return /^\d+(?:\.\d{1,2})?$/.test(cleaned)
      ? null
      : "Enter a valid non-negative dollar amount (for example 45000 or 45000.00).";
  },
};

const CERTIFICATE: FieldRule = {
  alphanumericOnly: true,
  maxLength: 10,
  validate: (v) =>
    /^[A-Z0-9]{6,10}$/i.test(v)
      ? null
      : "Enter the certificate number exactly as printed in red, 6 to 10 letters and numbers, with no spaces.",
};

const A_NUMBER_KEYS = new Set(["a_number", "alienNumber", "additional_info_a_number", "S03-Q002"]);
const isANumber = (f: RuleField) => {
  if (A_NUMBER_KEYS.has(f.key)) return true;
  if (/(?:^|_)alien_?number|(?:^|_)a_?number|anum/i.test(f.key)) return true;
  const labelText = `${f.label ?? ""} ${f.originalLabel ?? ""}`;
  return /\b(a-number|alien registration number)\b/i.test(labelText);
};
const USCIS_KEYS = new Set(["uscis_account", "uscisOnlineNumber"]);
const isUscisAccount = (f: RuleField) => {
  if (USCIS_KEYS.has(f.key)) return true;
  if (/remarks/i.test(f.key)) return false;
  return /uscis.*(?:account|acct|online|num)|acctidentifier/i.test(f.key);
};
const SSN_KEYS = new Set(["ssn"]);
const isSsn = (f: RuleField) =>
  SSN_KEYS.has(f.key) || /(?:^|_)ssn(?:$|_|\d)/i.test(f.key);
/** Form I-130 phone boxes sized for a 10-digit U.S. number. */
const US_PHONE_KEYS = new Set([
  "petitioner_daytimePhone",
  "petitioner_mobile",
  "interpreter_daytimePhone",
  "preparer_daytimePhone",
]);
const INTL_PHONE_KEYS = new Set([
  "daytimePhone",
  "mobilePhone",
  "S01-Q019",
  "S01-Q020",
  "S01-Q021",
  "S05-Q004",
  "S05-Q005",
  "pt2_l48_DaytimeTelephoneNum",
  "pt2_l61_DaytimeTelephoneNum",
  "p4_phone",
  "p4_mobile",
  "immigrant_daytime_phone",
  "pt2_l3_DaytimeTelephoneNumber",
]);
const isPhoneField = (f: RuleField) => {
  if (f.key === "S01-Q022") return false; // allows listing multiple phone numbers
  const labelText = `${f.label ?? ""} ${f.originalLabel ?? ""}`;
  // i864a.ts has a legacy key `pt7_l5_DaytimeTelephoneNumber` whose label is "Interpreter's last name?"
  if (/\blast name\b/i.test(labelText)) return false;
  return (
    US_PHONE_KEYS.has(f.key) ||
    INTL_PHONE_KEYS.has(f.key) ||
    /phone|mobile|telephone/i.test(f.key) ||
    f.key === "p10_prep_fax"
  );
};
const PASSPORT_KEYS = new Set([
  "S01-Q012",
  "pt2_l38e_Passport",
  "pt2_l38f_TravelDoc",
  "beneficiary_passportNumber",
  "beneficiary_travelDocNumber",
  "p1_passport_number",
]);
const I94_KEYS = new Set([
  "pt2_l38b_ArrivalDeparture",
  "beneficiary_i94Number",
  "p1_i94_number",
]);
const CERTIFICATE_KEYS = new Set(["certificate_number"]);
const isUsZip = (f: RuleField) => {
  if (!/(?:^|_)zip(?:$|_|code)/i.test(f.key)) return false;
  const labelText = `${f.label ?? ""} ${f.originalLabel ?? ""}`;
  if (/foreign|postal code/i.test(f.key + " " + labelText)) return false;
  return true;
};
const isTaxYear = (f: RuleField) => /tax_?year/i.test(f.key);
const isCurrencyAmount = (f: RuleField) => {
  if (f.key === "authorized_payment_amount") return false;
  if (/name|relationship|source|type|explanation|employer|occupation/i.test(f.key)) return false;
  return (
    /(?:^|_)(?:income|totalincome|annualincome|assets?|asset2value|amount|balance|real_estate|stocks|total_value)$/i.test(
      f.key
    ) || /p9_cash_benefit_row\d+_amount/i.test(f.key)
  );
};
const EMAIL_KEYS = new Set(["S01-Q023", "S05-Q006"]);
const isEmail = (f: RuleField) => {
  if (f.key === "S01-Q024") return false; // allows multiple other email addresses
  if (EMAIL_KEYS.has(f.key)) return true;
  return /email/i.test(f.key);
};

/** Returns today's local date formatted as YYYY-MM-DD for HTML date input bounds. */
export function getTodayIsoDate(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Parses an HTML date input value (YYYY-MM-DD) into a local date, or null. */
function parseIsoDate(v: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getMonth() === Number(m[2]) - 1 ? d : null;
}

const isBirthDate = (f: RuleField) => {
  const labelText = `${f.label ?? ""} ${f.originalLabel ?? ""}`.trim();
  // i129f.ts has a legacy key `pt1_l11_DateofBirth` whose label is actually "Date From (Physical Address 2)"
  if (/date from\s*\(physical address/i.test(labelText)) return false;
  return /birth|dob/i.test(f.key) || /\b(date of birth|birthday|born)\b/i.test(labelText);
};

const isFutureAllowedDate = (f: RuleField) => {
  const text = `${f.key} ${f.label ?? ""} ${f.originalLabel ?? ""}`;
  return /expir|exp_?date|expdate|valid_?until|intended|follow-to-join|later date|end_date|date_to/i.test(
    text
  );
};

const isPastOnlyDate = (f: RuleField) => {
  if (isBirthDate(f) || isFutureAllowedDate(f)) return false;
  const text = `${f.key} ${f.label ?? ""} ${f.originalLabel ?? ""}`;
  return /signature|today|payer_date|marr|divorc|issu|award|date_?from|start_?date|filing|retire|unemploy|proceeding|granted|admission|arrived|arrival|visa_decision/i.test(
    text
  );
};

const DATE_RULE: FieldRule = {
  validate: (v) => (parseIsoDate(v) ? null : "Enter a full date with a 4-digit year."),
};

const PAST_DATE_RULE: FieldRule = {
  validate: (v) => {
    const d = parseIsoDate(v);
    if (!d) return "Enter a full date with a 4-digit year.";
    if (v > getTodayIsoDate()) return "This date cannot be in the future.";
    return null;
  },
};

const BIRTH_DATE_RULE: FieldRule = {
  validate: (v) => {
    const d = parseIsoDate(v);
    if (!d) return "Enter a full date of birth with a 4-digit year.";
    if (d.getFullYear() < 1900) return "The date of birth must be in 1900 or later.";
    if (v > getTodayIsoDate()) return "The date of birth cannot be in the future.";
    return null;
  },
};

/** Returns HTML date input `min` / `max` bounds (YYYY-MM-DD) for date fields. */
export function getDateBounds(field: RuleField): { min?: string; max?: string } {
  if (field.type !== "date") return {};
  if (isBirthDate(field)) {
    return { min: "1900-01-01", max: getTodayIsoDate() };
  }
  if (isPastOnlyDate(field)) {
    return { max: getTodayIsoDate() };
  }
  return {};
}

/** The format rule for a field, or null when the field is not validated. */
export function getFieldRule(field: RuleField): FieldRule | null {
  if (field.type === "date") {
    if (isBirthDate(field)) return BIRTH_DATE_RULE;
    if (isPastOnlyDate(field)) return PAST_DATE_RULE;
    return DATE_RULE;
  }
  if (field.type !== "text") return null;
  if (isANumber(field)) return A_NUMBER;
  if (isUscisAccount(field)) return USCIS_ACCOUNT;
  if (isSsn(field)) return SSN;
  if (isPhoneField(field)) {
    return INTL_PHONE_KEYS.has(field.key) ? INTL_PHONE : US_PHONE;
  }
  if (PASSPORT_KEYS.has(field.key)) return PASSPORT;
  if (I94_KEYS.has(field.key)) return I94_NUMBER;
  if (isUsZip(field)) return US_ZIP;
  if (isEmail(field)) return EMAIL;
  if (field.key === "cc_number_1" || field.key === "cc_number_2" || field.key === "cc_number_3") {
    return CC_SEGMENT;
  }
  if (field.key === "cc_number_4") return CC_LAST_SEGMENT;
  if (field.key === "cc_cvv") return CC_CVV;
  if (field.key === "cc_expiration_date") return CC_EXPIRY;
  if (field.key === "routing_number") return ROUTING_NUMBER;
  if (field.key === "account_number") return BANK_ACCOUNT;
  if (isTaxYear(field)) return TAX_YEAR;
  if (isCurrencyAmount(field)) return CURRENCY_AMOUNT;
  if (field.key === "authorized_payment_amount") return PAYMENT_AMOUNT;
  if (CERTIFICATE_KEYS.has(field.key)) return CERTIFICATE;
  return null;
}

/** Error message for a field value, or null when it is empty or valid. Empty is never an error here. */
export function validateFieldValue(field: RuleField, value: string | undefined): string | null {
  const v = (value ?? "").trim();
  if (!v) return null;
  const rule = getFieldRule(field);
  return rule ? rule.validate(v) : null;
}

/** Cleans typed input for fields that only take digits or letters and digits. */
export function sanitizeFieldInput(field: RuleField, value: string): string {
  const rule = getFieldRule(field);
  if (!rule) return value;
  let out = value;
  if (rule.digitsOnly) out = out.replace(/\D/g, "");
  else if (rule.alphanumericOnly) out = out.replace(/[^a-z0-9]/gi, "").toUpperCase();
  return rule.maxLength ? out.slice(0, rule.maxLength) : out;
}
