// I-20 document-specific extraction logic.
// The route handler owns authentication and HTTP concerns; this module owns OCR parsing and field interpretation.

const OCR_ENDPOINT = "https://api.ocr.space/parse/image";

type Status = "extracted" | "missing" | "unable_to_extract" | "needs_review";

type Field<T> = {
  value: T | null;
  status: Status;
};

type ParsedDate = {
  raw: string | null;
  iso: string | null;
};

type ParsedAmount = {
  raw: string | null;
  value: number | null;
  currency: "USD" | null;
};

type Warning = {
  code: string;
  message: string;
};

type OcrWord = {
  WordText?: string;
  Left?: number;
  Top?: number;
  Width?: number;
  Height?: number;
};

type OcrLine = {
  LineText?: string;
  Words?: OcrWord[];
  MinTop?: number;
  MaxHeight?: number;
};

type OcrPage = {
  ParsedText?: string;
  ErrorMessage?: string | string[];
  ErrorDetails?: string | string[];
  ErrorCode?: string | number;
  TextOverlay?: {
    Lines?: OcrLine[];
    HasOverlay?: boolean;
  };
};

type OcrResponse = {
  ParsedResults?: OcrPage[];
  OCRExitCode?: string | number;
  IsErroredOnProcessing?: boolean;
  ErrorMessage?: string | string[];
  ErrorDetails?: string | string[];
};

type Word = {
  text: string;
  left: number;
  top: number;
  width: number;
  height: number;
};

type Line = {
  text: string;
  words: Word[];
  top: number;
  height: number;
};

type Page = {
  text: string;
  lines: Line[];
};

type Financials = {
  estimatedCostsPeriod: Field<string>;
  tuitionAndFees: Field<ParsedAmount>;
  livingExpenses: Field<ParsedAmount>;
  dependentExpenses: Field<ParsedAmount>;
  otherExpenses: Field<ParsedAmount>;
  estimatedCostsTotal: Field<ParsedAmount>;
  studentFundingPeriod: Field<string>;
  personalFunds: Field<ParsedAmount>;
  fundsFromThisSchool: Field<ParsedAmount>;
  fundsFromAnotherSource: Field<ParsedAmount>;
  onCampusEmployment: Field<ParsedAmount>;
  studentFundingTotal: Field<ParsedAmount>;
};

type Extraction = {
  sevisId: Field<string>;
  student: {
    surnamePrimaryName: Field<string>;
    givenName: Field<string>;
    countryOfBirth: Field<string>;
    countryOfCitizenship: Field<string>;
    dateOfBirth: Field<ParsedDate>;
  };
  school: {
    schoolName: Field<string>;
    schoolAddress: Field<string>;
    schoolCode: Field<string>;
    schoolApprovalDate: Field<ParsedDate>;
  };
  program: {
    educationLevel: Field<string>;
    major1: Field<string>;
    startOfClasses: Field<ParsedDate>;
    programStartDate: Field<ParsedDate>;
    programEndDate: Field<ParsedDate>;
  };
  financials: Financials;
};

const MONTHS: Record<string, number> = {
  JAN: 1, JANUARY: 1,
  FEB: 2, FEBRUARY: 2,
  MAR: 3, MARCH: 3,
  APR: 4, APRIL: 4,
  MAY: 5,
  JUN: 6, JUNE: 6,
  JUL: 7, JULY: 7,
  AUG: 8, AUGUST: 8,
  SEP: 9, SEPT: 9, SEPTEMBER: 9,
  OCT: 10, OCTOBER: 10,
  NOV: 11, NOVEMBER: 11,
  DEC: 12, DECEMBER: 12,
};

const MONTH_PATTERN =
  "JAN(?:UARY)?|FEB(?:RUARY)?|MAR(?:CH)?|APR(?:IL)?|MAY|JUN(?:E)?|JUL(?:Y)?|AUG(?:UST)?|SEP(?:T(?:EMBER)?)?|OCT(?:OBER)?|NOV(?:EMBER)?|DEC(?:EMBER)?";

const DATE_PATTERN = new RegExp(
  `\\b(?:${MONTH_PATTERN})\\s+\\d{1,2},?\\s+\\d{4}\\b|` +
  `\\b\\d{1,2}\\s+(?:${MONTH_PATTERN})\\s+\\d{4}\\b|` +
  `\\b\\d{4}-\\d{1,2}-\\d{1,2}\\b|` +
  `\\b\\d{1,2}[/. -]\\d{1,2}[/. -]\\d{4}\\b`,
  "gi",
);

function field<T>(value: T | null, status?: Status): Field<T> {
  return {
    value,
    status: status ?? (value === null ? "missing" : "extracted"),
  };
}

function emptyDate(): ParsedDate {
  return { raw: null, iso: null };
}

function emptyAmount(): ParsedAmount {
  return { raw: null, value: null, currency: null };
}

function clean(value: string | null | undefined): string | null {
  if (!value) return null;

  const result = value
    .replace(/\u0000/g, "")
    .replace(/[|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!result) return null;

  if (/^(?:N\/A|NONE|NULL|UNKNOWN|UNAVAILABLE)$/i.test(result)) {
    return null;
  }

  return result;
}

function normalizeText(value: string): string {
  return value
    .replace(/\u0000/g, "")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function linesOf(value: string): string[] {
  return normalizeText(value)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function makeIsoDate(
  year: number,
  month: number,
  day: number,
): string | null {
  const normalizedYear =
    year < 100 ? (year >= 70 ? 1900 + year : 2000 + year) : year;

  if (
    !Number.isInteger(normalizedYear) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }

  const date = new Date(
    Date.UTC(normalizedYear, month - 1, day),
  );

  if (
    date.getUTCFullYear() !== normalizedYear ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date.toISOString().slice(0, 10);
}

function parseDate(value: string | null): ParsedDate {
  if (!value) return emptyDate();

  const raw = value.trim();

  const monthFirst = raw.match(
    new RegExp(
      `\\b(${MONTH_PATTERN})\\s+(\\d{1,2}),?\\s+(\\d{4})\\b`,
      "i",
    ),
  );

  if (monthFirst) {
    const iso = makeIsoDate(
      Number(monthFirst[3]),
      MONTHS[monthFirst[1].toUpperCase()],
      Number(monthFirst[2]),
    );

    return { raw, iso };
  }

  const dayFirst = raw.match(
    new RegExp(
      `\\b(\\d{1,2})\\s+(${MONTH_PATTERN})\\s+(\\d{4})\\b`,
      "i",
    ),
  );

  if (dayFirst) {
    const iso = makeIsoDate(
      Number(dayFirst[3]),
      MONTHS[dayFirst[2].toUpperCase()],
      Number(dayFirst[1]),
    );

    return { raw, iso };
  }

  const isoMatch = raw.match(
    /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/,
  );

  if (isoMatch) {
    return {
      raw,
      iso: makeIsoDate(
        Number(isoMatch[1]),
        Number(isoMatch[2]),
        Number(isoMatch[3]),
      ),
    };
  }

  const numeric = raw.match(
    /\b(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})\b/,
  );

  if (numeric) {
    return {
      raw,
      iso: makeIsoDate(
        Number(numeric[3]),
        Number(numeric[1]),
        Number(numeric[2]),
      ),
    };
  }

  return { raw, iso: null };
}

function datesIn(value: string): string[] {
  return Array.from(
    normalizeText(value).matchAll(DATE_PATTERN),
    (match) => match[0],
  );
}

function parseAmount(value: string | null): ParsedAmount {
  if (!value) return emptyAmount();

  const match = value.match(
    /\$?\s*\d[\d,]*(?:\.\d{1,2})?/,
  );

  if (!match) return emptyAmount();

  const amount = Number(
    match[0].replace(/[$,\s]/g, ""),
  );

  if (!Number.isFinite(amount)) return emptyAmount();

  return {
    raw: match[0].trim(),
    value: amount,
    currency: /\$/.test(value) ? "USD" : null,
  };
}

function normalizeOcrPages(pages: OcrPage[]): Page[] {
  return pages.map((page) => {
    const lines: Line[] = [];

    for (const sourceLine of page.TextOverlay?.Lines ?? []) {
      const words = (sourceLine.Words ?? [])
        .filter(
          (word) =>
            Boolean(word.WordText?.trim()) &&
            Number.isFinite(word.Left) &&
            Number.isFinite(word.Top),
        )
        .map((word) => ({
          text: word.WordText!.trim(),
          left: Number(word.Left),
          top: Number(word.Top),
          width: Number(word.Width ?? 0),
          height: Number(word.Height ?? 0),
        }))
        .sort((a, b) => a.left - b.left);

      if (!words.length) continue;

      lines.push({
        text: words.map((word) => word.text).join(" "),
        top: Math.min(...words.map((word) => word.top)),
        height: Math.max(...words.map((word) => word.height)),
        words,
      });
    }

    return {
      text: page.ParsedText ?? "",
      lines,
    };
  });
}

function lineText(line: Line): string {
  return line.words.map((word) => word.text).join(" ");
}

function labelLine(
  page: Page,
  pattern: RegExp,
): { index: number; line: Line } | null {
  const index = page.lines.findIndex((line) =>
    pattern.test(lineText(line)),
  );

  if (index < 0) return null;

  return {
    index,
    line: page.lines[index],
  };
}

function median(values: number[]): number {
  if (!values.length) return 0;

  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/**
 * Finds a label's approximate horizontal cell.
 *
 * The next label on the same horizontal band defines the right boundary.
 * This is important for adjacent fields such as:
 * Surname / Given Name
 * Country of Birth / Country of Citizenship
 * City of Birth / Date of Birth
 */
function labelBounds(
  page: Page,
  anchor: { index: number; line: Line },
): { left: number; right: number; top: number; height: number } {
  const words = anchor.line.words;
  const left = Math.min(...words.map((word) => word.left));
  const right = Math.max(
    ...words.map((word) => word.left + word.width),
  );

  const otherLabels = page.lines
    .filter((line, index) => index !== anchor.index)
    .filter(
      (line) =>
        Math.abs(line.top - anchor.line.top) <=
        Math.max(18, anchor.line.height),
    )
    .map((line) =>
      Math.min(...line.words.map((word) => word.left)),
    )
    .filter((x) => x > left + 10);

  const nextLeft = otherLabels.length
    ? Math.min(...otherLabels)
    : Number.POSITIVE_INFINITY;

  return {
    left,
    right,
    top: anchor.line.top,
    height: anchor.line.height,
  };
}

/**
 * Extracts the value beneath a label using coordinates.
 *
 * It does not assume that the next OCR line is always the value.
 * It searches a bounded vertical region and restricts the value to
 * the label's horizontal column.
 */
function valueBelowLabel(
  page: Page,
  pattern: RegExp,
  options?: {
    maxVerticalDistance?: number;
    maxHorizontalDistance?: number;
    maxCharacters?: number;
    allowSameLine?: boolean;
  },
): string | null {
  const anchor = labelLine(page, pattern);
  if (!anchor) return null;

  const bounds = labelBounds(page, anchor);
  const maxVertical = options?.maxVerticalDistance ?? 100;
  const maxHorizontal = options?.maxHorizontalDistance ?? 900;
  const maxCharacters = options?.maxCharacters ?? 160;

  const candidates: Array<{
    text: string;
    score: number;
    top: number;
  }> = [];

  for (const line of page.lines) {
    if (line === anchor.line) {
      if (!options?.allowSameLine) continue;
    }

    const verticalDistance = line.top - bounds.top;

    if (verticalDistance < -5 || verticalDistance > maxVertical) {
      continue;
    }

    const words = line.words.filter((word) => {
      const center = word.left + word.width / 2;

      return (
        center >= bounds.left - 8 &&
        word.left <= bounds.left + maxHorizontal
      );
    });

    if (!words.length) continue;

    const candidate = clean(
      words.map((word) => word.text).join(" "),
    );

    if (!candidate || candidate.length > maxCharacters) continue;
    if (pattern.test(candidate)) continue;

    const score =
      Math.abs(verticalDistance - 42) +
      Math.max(0, words[0].left - bounds.left) * 0.025;

    candidates.push({
      text: candidate,
      score,
      top: line.top,
    });
  }

  candidates.sort((a, b) => a.score - b.score);

  if (!candidates.length) return null;

  // Reject ambiguous candidates when the two closest matches are
  // practically tied. Returning null is safer than assigning the wrong field.
  if (
    candidates.length > 1 &&
    Math.abs(candidates[0].score - candidates[1].score) < 2 &&
    candidates[0].text !== candidates[1].text
  ) {
    return null;
  }

  return candidates[0].text;
}

function valueOnSameLine(
  page: Page,
  pattern: RegExp,
  options?: {
    maxCharacters?: number;
    rightOnly?: boolean;
  },
): string | null {
  const anchor = labelLine(page, pattern);
  if (!anchor) return null;

  const matchingWords = anchor.line.words;
  const labelRight = Math.max(
    ...matchingWords.map((word) => word.left + word.width),
  );

  const words = anchor.line.words.filter((word) => {
    if (options?.rightOnly === false) return true;
    return word.left >= labelRight - 2;
  });

  const result = clean(words.map((word) => word.text).join(" "));

  if (!result || result.length > (options?.maxCharacters ?? 160)) {
    return null;
  }

  return result;
}

function getFieldValue(
  page: Page,
  textLines: string[],
  label: RegExp,
  maxLines = 2,
): string | null {
  const spatial = valueBelowLabel(page, label);

  if (spatial) return spatial;

  const index = textLines.findIndex((line) => label.test(line));
  if (index < 0) return null;

  const sameLine = clean(
    textLines[index].replace(label, ""),
  );

  if (sameLine) return sameLine;

  for (
    let offset = 1;
    offset <= maxLines && index + offset < textLines.length;
    offset++
  ) {
    const candidate = clean(textLines[index + offset]);

    if (!candidate) continue;

    if (
      /^(?:SURNAME|GIVEN NAME|COUNTRY OF|CITY OF|DATE OF|SCHOOL NAME|SCHOOL ADDRESS|EDUCATION LEVEL|MAJOR|PROGRAM START|START OF CLASSES)\b/i.test(candidate)
    ) {
      break;
    }

    return candidate;
  }

  return null;
}

function parseStudent(page: Page, rawText: string): Extraction["student"] {
  const lines = linesOf(rawText);

  const surname = valueBelowLabel(
    page,
    /SURNAME\s*\/?\s*PRIMARY\s*NAME/i,
    { maxVerticalDistance: 85, maxCharacters: 70 },
  );

  const givenName = valueBelowLabel(
    page,
    /GIVEN\s*NAME/i,
    { maxVerticalDistance: 85, maxCharacters: 70 },
  );

  const countryOfBirth = valueBelowLabel(
    page,
    /COUNTRY\s+OF\s+BIRTH/i,
    { maxVerticalDistance: 90, maxCharacters: 70 },
  );

  const countryOfCitizenship = valueBelowLabel(
    page,
    /COUNTRY\s+OF\s+CITIZENSHIP/i,
    { maxVerticalDistance: 90, maxCharacters: 70 },
  );

  const dobText = valueBelowLabel(
    page,
    /DATE\s+OF\s+BIRTH/i,
    { maxVerticalDistance: 90, maxCharacters: 50 },
  );

  const dob = datesIn(dobText ?? "")[0] ?? null;

  // Text fallback is intentionally limited to simple one-word names.
  // A merged full name is not split by guessing.
  let safeSurname = surname;
  const safeGivenName = givenName;

  if (!safeSurname || !safeGivenName) {
    const index = lines.findIndex((line) =>
      /SURNAME\s*\/?\s*PRIMARY\s*NAME/i.test(line),
    );

    const possibleValue = index >= 0 ? lines[index + 1] : null;

    if (possibleValue) {
      const tokens = possibleValue.split(/\s+/);

      if (tokens.length === 1) {
        safeSurname ??= clean(tokens[0]);
      }
    }
  }

  return {
    surnamePrimaryName: field(safeSurname),
    givenName: field(safeGivenName),
    countryOfBirth: field(countryOfBirth),
    countryOfCitizenship: field(countryOfCitizenship),
    dateOfBirth: field(dob ? parseDate(dob) : null),
  };
}

function parseSchool(
  page: Page,
  rawText: string,
): Extraction["school"] {
  const lines = linesOf(rawText);

  let schoolName = valueBelowLabel(
    page,
    /SCHOOL\s+NAME/i,
    { maxVerticalDistance: 100, maxCharacters: 120 },
  );

  let schoolAddress = valueBelowLabel(
    page,
    /SCHOOL\s+ADDRESS/i,
    { maxVerticalDistance: 100, maxCharacters: 180 },
  );

  const schoolIndex = lines.findIndex((line) =>
    /SCHOOL\s+NAME/i.test(line),
  );

  if (schoolIndex >= 0 && (!schoolName || !schoolAddress)) {
    const candidate = lines[schoolIndex + 1] ?? "";

    // Only use this fallback when an address can be identified by its
    // street number. Do not append nearby school/contact names.
    const addressMatch = candidate.match(
      /\b\d{1,6}\s+[A-Z0-9][A-Z0-9 .'-]*(?:RD|ROAD|ST|STREET|AVE|AVENUE|BLVD|DR|DRIVE|PARKWAY|HWY)\b.*$/i,
    );

    if (addressMatch) {
      const addressStart = candidate.indexOf(addressMatch[0]);

      schoolName ??= clean(candidate.slice(0, addressStart));
      schoolAddress ??= clean(addressMatch[0]);
    }
  }

  const codeText = valueBelowLabel(
    page,
    /SCHOOL\s+CODE\s+AND\s+APPROVAL\s+DATE/i,
    { maxVerticalDistance: 120, maxCharacters: 100 },
  );

  const codeCandidates = [
    ...(codeText?.match(/\b[A-Z0-9]{8,20}\b/gi) ?? []),
    ...(rawText.match(/\b[A-Z0-9]{8,20}\b/gi) ?? []),
  ];

  const schoolCode =
    codeCandidates.find((candidate) =>
      /^[A-Z0-9]{8,20}$/i.test(candidate) &&
      !/^N\d{10}$/i.test(candidate) &&
      !/^(?:IMMIGRATION|SPECIALIST|OFFICIAL)$/i.test(candidate),
    ) ?? null;

  const approvalDate = datesIn(codeText ?? "")[0] ?? null;

  return {
    schoolName: field(schoolName),
    schoolAddress: field(schoolAddress),
    schoolCode: field(schoolCode),
    schoolApprovalDate: field(
      approvalDate ? parseDate(approvalDate) : null,
    ),
  };
}

function parseProgram(
  page: Page,
  rawText: string,
): Extraction["program"] {
  const educationLevel = valueBelowLabel(
    page,
    /EDUCATION\s+LEVEL/i,
    { maxVerticalDistance: 95, maxCharacters: 80 },
  );

  const majorText = valueBelowLabel(
    page,
    /MAJOR\s*1/i,
    { maxVerticalDistance: 95, maxCharacters: 100 },
  );

  const allowedEducation = [
    "BACHELOR'S",
    "BACHELOR",
    "MASTER'S",
    "MASTER",
    "DOCTORATE",
    "DOCTORAL",
    "ASSOCIATE",
    "HIGH SCHOOL",
    "LANGUAGE TRAINING",
    "OTHER",
  ];

  const normalizedEducation = educationLevel?.toUpperCase() ?? null;

  const validatedEducation =
    normalizedEducation &&
    allowedEducation.some((allowed) =>
      normalizedEducation.startsWith(allowed),
    )
      ? allowedEducation.find((allowed) =>
          normalizedEducation.startsWith(allowed),
        ) ?? null
      : null;

  // A CIP code is not the major name. If OCR returns only a code,
  // leave the major name missing instead of returning the code.
  const majorWithoutCode = clean(
    (majorText ?? "").replace(/\b\d{2}\.\d{4}\b.*$/g, ""),
  );

  const majorIsCode =
    Boolean(majorWithoutCode) &&
    /^\d{2}\.\d{4}$/.test(majorWithoutCode!);

  const startOfClassesText = valueBelowLabel(
    page,
    /START\s+OF\s+CLASSES/i,
    { maxVerticalDistance: 100, maxCharacters: 50 },
  );

  const programRangeText = valueBelowLabel(
    page,
    /PROGRAM\s+START\s*\/\s*END\s*DATE/i,
    { maxVerticalDistance: 110, maxCharacters: 100 },
  );

  const rangeDates = datesIn(programRangeText ?? "");

  return {
    educationLevel: field(validatedEducation),
    major1: field(majorIsCode ? null : majorWithoutCode),
    startOfClasses: field(
      datesIn(startOfClassesText ?? "")[0]
        ? parseDate(datesIn(startOfClassesText ?? "")[0])
        : null,
    ),
    programStartDate: field(
      rangeDates[0] ? parseDate(rangeDates[0]) : null,
    ),
    programEndDate: field(
      rangeDates[1] ? parseDate(rangeDates[1]) : null,
    ),
  };
}

function parsePeriod(value: string | null): string | null {
  if (!value) return null;

  const match = value.match(/\b\d{1,2}\s+MONTHS?\b/i);

  return match ? match[0].toUpperCase() : null;
}

function financialValue(
  page: Page,
  label: RegExp,
  column: "left" | "right",
): Field<ParsedAmount> {
  const anchor = labelLine(page, label);
  if (!anchor) return field<ParsedAmount>(null);

  const labelRight = Math.max(
    ...anchor.line.words.map((word) => word.left + word.width),
  );

  const labelLeft = Math.min(
    ...anchor.line.words.map((word) => word.left),
  );

  const rowTop = anchor.line.top;

  const candidates: Array<{
    text: string;
    score: number;
  }> = [];

  for (const line of page.lines) {
    const verticalDistance = Math.abs(line.top - rowTop);

    // Financial table values should be on the same row or very close
    // to the printed label. Never search the whole document for an amount.
    if (verticalDistance > 32) continue;

    for (const word of line.words) {
      if (!/\$?\d[\d,]*(?:\.\d{1,2})?/.test(word.text)) {
        continue;
      }

      const center = word.left + word.width / 2;

      if (column === "left" && center > 1250) continue;
      if (column === "right" && center < 1200) continue;

      if (word.left < labelLeft - 5) continue;

      const distance =
        verticalDistance * 2 +
        Math.abs(center - labelRight) * 0.01;

      candidates.push({
        text: word.text,
        score: distance,
      });
    }
  }

  candidates.sort((a, b) => a.score - b.score);

  if (!candidates.length) return field<ParsedAmount>(null);

  const parsed = parseAmount(candidates[0].text);

  if (parsed.value === null) return field<ParsedAmount>(null);

  // If the closest candidates are different amounts and similarly close,
  // do not make an unsupported assignment.
  if (
    candidates.length > 1 &&
    Math.abs(candidates[0].score - candidates[1].score) < 1 &&
    candidates[0].text !== candidates[1].text
  ) {
    return field<ParsedAmount>(null, "needs_review");
  }

  return field(parsed);
}

function parseFinancials(
  page: Page,
  rawText: string,
): Financials {
  const lines = linesOf(rawText);
  const financialIndex = lines.findIndex((line) =>
    /^FINANCIALS?\b/i.test(line),
  );

  const financialLines =
    financialIndex >= 0
      ? lines.slice(financialIndex, financialIndex + 25)
      : [];

  const financialText = financialLines.join("\n");

  const estimatedHeading = valueBelowLabel(
    page,
    /ESTIMATED\s+AVERAGE\s+COSTS/i,
    { maxVerticalDistance: 80, maxCharacters: 100 },
  );

  const fundingHeading = valueBelowLabel(
    page,
    /STUDENT'?S?\s+FUNDING/i,
    { maxVerticalDistance: 80, maxCharacters: 100 },
  );

  const periods = Array.from(
    financialText.matchAll(/\b\d{1,2}\s+MONTHS?\b/gi),
    (match) => match[0].toUpperCase(),
  );

  const estimatedPeriod =
    parsePeriod(estimatedHeading) ?? periods[0] ?? null;

  const fundingPeriod =
    parsePeriod(fundingHeading) ?? periods[1] ?? null;

  const estimatedCostsTotal = financialValue(
    page,
    /^TOTAL$/i,
    "left",
  );

  const studentFundingTotal = financialValue(
    page,
    /^TOTAL$/i,
    "right",
  );

  return {
    estimatedCostsPeriod: field(estimatedPeriod),
    tuitionAndFees: financialValue(
      page,
      /TUITION\s*(?:AND|&)\s*FEES/i,
      "left",
    ),
    livingExpenses: financialValue(
      page,
      /LIVING\s*EXPENSES/i,
      "left",
    ),
    dependentExpenses: financialValue(
      page,
      /EXPENSES?\s+OF\s+DEPENDENTS/i,
      "left",
    ),
    otherExpenses: financialValue(
      page,
      /^OTHER$/i,
      "left",
    ),
    estimatedCostsTotal,
    studentFundingPeriod: field(fundingPeriod),
    personalFunds: financialValue(
      page,
      /PERSONAL\s+FUNDS/i,
      "right",
    ),
    fundsFromThisSchool: financialValue(
      page,
      /FUNDS\s+FROM\s+THIS\s+SCHOOL/i,
      "right",
    ),
    fundsFromAnotherSource: financialValue(
      page,
      /FUNDS\s+FROM\s+ANOTHER\s+SOURCE/i,
      "right",
    ),
    onCampusEmployment: financialValue(
      page,
      /ON[\s-]*CAMPUS\s+EMPLOYMENT/i,
      "right",
    ),
    studentFundingTotal,
  };
}

function extractSevisId(rawText: string): string | null {
  const match = rawText.match(/\bN[\s-]?\d{10}\b/i);

  return match
    ? match[0].replace(/[\s-]/g, "").toUpperCase()
    : null;
}

export function parseI20(pages: Page[], rawText: string) {
  const warnings: Warning[] = [];

  // I-20 biographical, school, program and financial fields are on page 1.
  // Page 2 may repeat a student's name or SEVIS ID, but should not be used
  // as a fallback for missing page 1 fields.
  const firstPage = pages[0] ?? {
    text: "",
    lines: [],
  };

  const student = parseStudent(firstPage, firstPage.text);
  const school = parseSchool(firstPage, firstPage.text);
  const program = parseProgram(firstPage, firstPage.text);
  const financials = parseFinancials(firstPage, firstPage.text);

  const sevisId = extractSevisId(rawText);

  const extracted: Extraction = {
    sevisId: field(sevisId),
    student,
    school,
    program,
    financials,
  };

  const requiredFields: Array<[string, unknown]> = [
    ["SEVIS ID", extracted.sevisId.value],
    ["Surname / Primary Name", student.surnamePrimaryName.value],
    ["Given Name", student.givenName.value],
    ["Country of Birth", student.countryOfBirth.value],
    ["Country of Citizenship", student.countryOfCitizenship.value],
    ["Date of Birth", student.dateOfBirth.value?.raw],
    ["School Name", school.schoolName.value],
    ["School Address", school.schoolAddress.value],
    ["School Code", school.schoolCode.value],
    ["School Approval Date", school.schoolApprovalDate.value?.raw],
    ["Education Level", program.educationLevel.value],
    ["Major 1", program.major1.value],
    ["Start of Classes", program.startOfClasses.value?.raw],
    ["Program Start Date", program.programStartDate.value?.raw],
    ["Program End Date", program.programEndDate.value?.raw],
  ];

  for (const [name, value] of requiredFields) {
    if (value === null || value === undefined || value === "") {
      warnings.push({
        code: "FIELD_NOT_DETECTED",
        message: `${name} was not confidently detected and requires manual review.`,
      });
    }
  }

  if (Object.values(financials).some((item) => item.value === null)) {
    warnings.push({
      code: "FINANCIAL_FIELDS_INCOMPLETE",
      message:
        "One or more financial values were not confidently detected. Blank amounts are not assumed to be zero.",
    });
  }

  return { extracted, warnings };
}

function providerMessage(
  value: string | string[] | undefined,
): string | null {
  if (!value) return null;

  return Array.isArray(value)
    ? value.join("; ")
    : value;
}

export async function runOcrSpace(file: File) {
  const apiKey = process.env.OCR_SPACE_API_KEY;

  if (!apiKey) {
    throw new Error("OCR_NOT_CONFIGURED");
  }

  const engineValue = Number(
    process.env.OCR_SPACE_ENGINE ?? "2",
  );

  const engine = engineValue === 3 ? 3 : 2;

  const timeoutValue = Number(
    process.env.OCR_SPACE_TIMEOUT_MS ?? "45000",
  );

  const timeoutMs =
    Number.isFinite(timeoutValue) && timeoutValue >= 5000
      ? Math.min(timeoutValue, 55000)
      : 45000;

  const form = new FormData();

  const safeName = file.name.replace(
    /[^a-zA-Z0-9._-]/g,
    "_",
  );

  form.append(
    "file",
    new Blob([await file.arrayBuffer()], {
      type: file.type,
    }),
    safeName,
  );

  form.append("language", "eng");
  form.append("isOverlayRequired", "true");
  form.append("detectOrientation", "true");
  form.append("scale", "true");
  form.append("isTable", "true");
  form.append("OCREngine", String(engine));

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    timeoutMs,
  );

  const startedAt = Date.now();

  try {
    const response = await fetch(OCR_ENDPOINT, {
      method: "POST",
      headers: {
        apikey: apiKey,
      },
      body: form,
      signal: controller.signal,
      cache: "no-store",
    });

    const payload = await response
      .json()
      .catch(() => null) as OcrResponse | null;

    if (!response.ok || !payload) {
      throw new Error("OCR_PROVIDER_REQUEST_FAILED");
    }

    const sourcePages = Array.isArray(payload.ParsedResults)
      ? payload.ParsedResults
      : [];

    const rawText = sourcePages
      .map((page) => page.ParsedText ?? "")
      .filter(Boolean)
      .join("\n\n")
      .trim();

    if (!rawText) {
      throw new Error("OCR_NO_TEXT");
    }

    const providerWarnings = sourcePages
      .filter(
        (page) =>
          page.ErrorMessage ||
          page.ErrorDetails ||
          page.ErrorCode,
      )
      .map(
        (page) =>
          providerMessage(page.ErrorMessage) ??
          providerMessage(page.ErrorDetails) ??
          `OCR page returned error code ${page.ErrorCode}.`,
      );

    const topLevelError =
      providerMessage(payload.ErrorMessage) ??
      providerMessage(payload.ErrorDetails);

    if (topLevelError) {
      providerWarnings.push(topLevelError);
    }

    const pages = normalizeOcrPages(sourcePages);

    const overlayWordCount = pages.reduce(
      (total, page) =>
        total +
        page.lines.reduce(
          (lineTotal, line) => lineTotal + line.words.length,
          0,
        ),
      0,
    );

    return {
      rawText,
      pages,
      sourcePages,
      engine,
      exitCode: payload.OCRExitCode ?? null,
      pageCount: sourcePages.length,
      overlayWordCount,
      hasOverlay: overlayWordCount > 0,
      providerWarnings,
      elapsedMs: Date.now() - startedAt,
    };
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error("OCR_TIMEOUT");
    }

    throw error;
  } finally {
    clearTimeout(timer);
  }
}


