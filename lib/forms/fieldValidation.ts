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
  inputMode?: "numeric" | "tel" | "text";
  /** Returns an error message for a non-empty value, or null when it is valid. */
  validate: (value: string) => string | null;
};

type RuleField = { key: string; type: string; label?: string };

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

const CERTIFICATE: FieldRule = {
  alphanumericOnly: true,
  maxLength: 10,
  validate: (v) =>
    /^[A-Z0-9]{6,10}$/i.test(v)
      ? null
      : "Enter the certificate number exactly as printed in red, 6 to 10 letters and numbers, with no spaces.",
};

const A_NUMBER_KEYS = new Set(["a_number", "alienNumber", "additional_info_a_number"]);
const USCIS_KEYS = new Set(["uscis_account", "uscisOnlineNumber"]);
const SSN_KEYS = new Set(["ssn"]);
/** Form I-130 phone boxes sized for a 10-digit U.S. number. */
const US_PHONE_KEYS = new Set([
  "petitioner_daytimePhone",
  "petitioner_mobile",
  "interpreter_daytimePhone",
  "preparer_daytimePhone",
]);
const INTL_PHONE_KEYS = new Set(["daytimePhone", "mobilePhone"]);
const PASSPORT_KEYS = new Set(["beneficiary_passportNumber", "beneficiary_travelDocNumber"]);
const CERTIFICATE_KEYS = new Set(["certificate_number"]);

/** Parses an HTML date input value (YYYY-MM-DD) into a local date, or null. */
function parseIsoDate(v: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getMonth() === Number(m[2]) - 1 ? d : null;
}

const isBirthDate = (f: RuleField) => /birth|(^|_)dob$/i.test(f.key);

const DATE_RULE: FieldRule = {
  validate: (v) => (parseIsoDate(v) ? null : "Enter a full date with a 4-digit year."),
};

const BIRTH_DATE_RULE: FieldRule = {
  validate: (v) => {
    const d = parseIsoDate(v);
    if (!d) return "Enter a full date of birth with a 4-digit year.";
    if (d.getFullYear() < 1900) return "The date of birth must be in 1900 or later.";
    if (d.getTime() > Date.now()) return "The date of birth cannot be in the future.";
    return null;
  },
};

/** The format rule for a field, or null when the field is not validated. */
export function getFieldRule(field: RuleField): FieldRule | null {
  if (field.type === "date") return isBirthDate(field) ? BIRTH_DATE_RULE : DATE_RULE;
  if (field.type !== "text") return null;
  if (A_NUMBER_KEYS.has(field.key)) return A_NUMBER;
  if (USCIS_KEYS.has(field.key)) return USCIS_ACCOUNT;
  if (SSN_KEYS.has(field.key)) return SSN;
  if (US_PHONE_KEYS.has(field.key)) return US_PHONE;
  if (INTL_PHONE_KEYS.has(field.key)) return INTL_PHONE;
  if (PASSPORT_KEYS.has(field.key)) return PASSPORT;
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
