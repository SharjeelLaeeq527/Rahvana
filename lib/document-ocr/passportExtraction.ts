// Passport document-specific extraction logic.
// Keep visual/MRZ parsing here so the API route only handles auth, validation, and responses.

const OCR_SPACE_ENDPOINT = "https://api.ocr.space/parse/image";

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

type OcrSpacePage = {
  ParsedText?: string;
  TextOverlay?: { Lines?: OcrLine[] };
  ErrorMessage?: string | string[];
  ErrorDetails?: string | string[];
  ErrorCode?: string | number;
  FileParseExitCode?: string | number;
};

type OcrSpaceResponse = {
  ParsedResults?: OcrSpacePage[];
  OCRExitCode?: string | number;
  IsErroredOnProcessing?: boolean;
  ErrorMessage?: string | string[];
  ErrorDetails?: string | string[];
  ProcessingTimeInMilliseconds?: string | number;
};

type FieldResult<T> = {
  value: T | null;
  status: "extracted" | "missing" | "unable_to_extract" | "needs_review";
};

type PassportDate = {
  raw: string | null;
  iso: string | null;
};

type MrzCheck = {
  available: boolean;
  passed: boolean | null;
};

type ExtractionWarning = {
  code: string;
  message: string;
};

type OverlayPage = {
  page: number;
  lines: OcrLine[];
};

type PassportExtraction = {
  surname: FieldResult<string>;
  givenNames: FieldResult<string>;
  nationality: FieldResult<string>;
  dateOfBirth: FieldResult<PassportDate>;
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

function field<T>(
  value: T | null,
  status?: FieldResult<T>["status"]
): FieldResult<T> {
  return {
    value,
    status: status ?? (value === null ? "missing" : "extracted"),
  };
}

function missingMrzCheck(): MrzCheck {
  return { available: false, passed: null };
}

function normalizeText(value: string): string {
  return value
    .replace(/\u0000/g, "")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function getLines(value: string): string[] {
  return normalizeText(value)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function cleanValue(value: string | null | undefined): string | null {
  if (!value) return null;

  const cleaned = value
    .replace(/[\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s:|_-]+|[\s:|_-]+$/g, "")
    .trim();

  return cleaned || null;
}

function normalizeMrzLine(value: string): string {
  return value
    .toUpperCase()
    // OCR.space can mistake the MRZ filler "<" for these glyphs.
    .replace(/[ãã€ˆï¼œâ€¹]/g, "<")
    .replace(/[Â«Â»]/g, "<")
    .replace(/[ \t\r\n]/g, "")
    .replace(/[^A-Z0-9<]/g, "");
}

function normalizeName(value: string | null): string | null {
  if (!value) return null;

  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "") || null;
}

function compareNames(a: string | null, b: string | null): boolean | null {
  const left = normalizeName(a);
  const right = normalizeName(b);

  return left && right ? left === right : null;
}

function makeIsoDate(
  year: number,
  month: number,
  day: number
): string | null {
  const normalizedYear =
    year < 100 ? (year >= 70 ? 1900 + year : 2000 + year) : year;

  if (
    normalizedYear < 1900 ||
    normalizedYear > 2100 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }

  const date = new Date(Date.UTC(normalizedYear, month - 1, day));

  if (
    date.getUTCFullYear() !== normalizedYear ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date.toISOString().slice(0, 10);
}

function parseVisibleDate(value: string | null): PassportDate {
  if (!value) return { raw: null, iso: null };

  const raw = value.trim().replace(/\s+/g, " ");

  // DD MMM YYYY, e.g. 14 JUL 2004.
  const dayFirst = raw.match(
    /\b(\d{1,2})[\s-]+([A-Z]{3,9})[\s,-]+(\d{4})\b/i
  );

  if (dayFirst) {
    const month = MONTHS[dayFirst[2].toUpperCase()];
    return {
      raw,
      iso: month
        ? makeIsoDate(Number(dayFirst[3]), month, Number(dayFirst[1]))
        : null,
    };
  }

  // MMM DD YYYY, e.g. JUL 14 2004.
  const monthFirst = raw.match(
    /\b([A-Z]{3,9})[\s-]+(\d{1,2})[\s,-]+(\d{4})\b/i
  );

  if (monthFirst) {
    const month = MONTHS[monthFirst[1].toUpperCase()];
    return {
      raw,
      iso: month
        ? makeIsoDate(Number(monthFirst[3]), month, Number(monthFirst[2]))
        : null,
    };
  }

  // ISO format is unambiguous.
  const iso = raw.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) {
    return {
      raw,
      iso: makeIsoDate(Number(iso[1]), Number(iso[2]), Number(iso[3])),
    };
  }

  // Numeric dates are accepted only when the order is unambiguous.
  const numeric = raw.match(
    /\b(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})\b/
  );

  if (numeric) {
    const first = Number(numeric[1]);
    const second = Number(numeric[2]);
    const year = Number(numeric[3]);

    if (first > 12 && second <= 12) {
      return { raw, iso: makeIsoDate(year, second, first) };
    }

    if (second > 12 && first <= 12) {
      return { raw, iso: makeIsoDate(year, first, second) };
    }
  }

  return { raw, iso: null };
}

function parseMrzDate(
  value: string,
  kind: "birth" | "expiry"
): PassportDate {
  if (!/^\d{6}$/.test(value)) {
    return { raw: value || null, iso: null };
  }

  const yy = Number(value.slice(0, 2));
  const month = Number(value.slice(2, 4));
  const day = Number(value.slice(4, 6));
  const currentYear = new Date().getUTCFullYear();

  let year: number;

  if (kind === "birth") {
    // Select a plausible birth year, rather than using a fixed century cutoff.
    const candidates = [1900 + yy, 2000 + yy];
    const plausible = candidates.filter(
      (candidate) =>
        candidate <= currentYear &&
        candidate >= currentYear - 120
    );

    year = plausible.length
      ? Math.max(...plausible)
      : candidates[0];
  } else {
    // Passport expiry is normally within a contemporary validity window.
    const candidates = [2000 + yy, 1900 + yy];
    const plausible = candidates.filter(
      (candidate) =>
        candidate >= currentYear - 20 &&
        candidate <= currentYear + 30
    );

    year = plausible.length
      ? plausible[0]
      : candidates[0];
  }

  return {
    raw: value,
    iso: makeIsoDate(year, month, day),
  };
}

function calculateMrzCheckDigit(value: string): number {
  const weights = [7, 3, 1];
  let total = 0;

  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    let numericValue = 0;

    if (char === "<") {
      numericValue = 0;
    } else if (/\d/.test(char)) {
      numericValue = Number(char);
    } else if (/[A-Z]/.test(char)) {
      numericValue = char.charCodeAt(0) - 55;
    }

    total += numericValue * weights[i % 3];
  }

  return total % 10;
}

function validateMrzCheckDigit(
  value: string,
  digit: string
): MrzCheck {
  if (!/^\d$/.test(digit)) return missingMrzCheck();

  return {
    available: true,
    passed: calculateMrzCheckDigit(value) === Number(digit),
  };
}

/**
 * OCR.space may split the MRZ across overlay words or return filler
 * characters as "ã". Prefer complete 44-character rows.
 */
function findMrzLines(
  rawText: string,
  overlay: OverlayPage[]
): [string, string] | null {
  const candidates: string[] = [];

  for (const line of getLines(rawText)) {
    const normalized = normalizeMrzLine(line);
    if (normalized.length >= 35) candidates.push(normalized);
  }

  for (const page of overlay) {
    for (const line of page.lines) {
      const fromWords = (line.Words ?? [])
        .map((word) => word.WordText ?? "")
        .join("");

      const normalized = normalizeMrzLine(
        fromWords || line.LineText || ""
      );

      if (normalized.length >= 35) candidates.push(normalized);
    }
  }

  const unique = [...new Set(candidates)];

  const firstRows = unique
    .filter((line) => line.startsWith("P<PAK") || line.startsWith("PPAK"))
    .map((line) => {
      if (line.startsWith("PPAK")) {
        line = `P<${line.slice(1)}`;
      }
      return line.slice(0, 44);
    })
    .filter((line) => line.length === 44);

  const secondRows = unique
    .filter((line) => line.length >= 44)
    .map((line) => line.slice(0, 44))
    .filter(
      (line) =>
        line.length === 44 &&
        line.slice(10, 13) === "PAK" &&
        /^[A-Z0-9]{9}\d/.test(line)
    );

  for (const first of firstRows) {
    for (const second of secondRows) {
      return [first, second];
    }
  }

  return null;
}

function parseMrz(
  rawText: string,
  overlay: OverlayPage[]
) {
  const rows = findMrzLines(rawText, overlay);

  if (!rows) {
    return {
      detected: false,
      format: "unknown" as const,
      surname: field<string>(null),
      givenNames: field<string>(null),
      countryCode: field<string>(null),
      dateOfBirth: field<PassportDate>(null),
      dateOfExpiry: field<PassportDate>(null),
      sex: field<string>(null),
      checkDigits: {
        documentNumber: missingMrzCheck(),
        dateOfBirth: missingMrzCheck(),
        dateOfExpiry: missingMrzCheck(),
        composite: missingMrzCheck(),
      },
    };
  }

  const [line1, line2] = rows;

  const nameContent = line1.slice(5);
  const nameParts = nameContent.split("<<");

  const surname = cleanValue(
    (nameParts[0] ?? "").replace(/</g, " ")
  );

  const givenNames = cleanValue(
    nameParts.slice(1).join(" ").replace(/</g, " ")
  );

  const documentNumber = line2.slice(0, 9);
  const countryCode = line2.slice(10, 13);
  const birthRaw = line2.slice(13, 19);
  const expiryRaw = line2.slice(21, 27);
  const sexChar = line2[20];

  const documentCheck = validateMrzCheckDigit(
    documentNumber,
    line2[9]
  );

  const birthCheck = validateMrzCheckDigit(
    birthRaw,
    line2[19]
  );

  const expiryCheck = validateMrzCheckDigit(
    expiryRaw,
    line2[27]
  );

  const compositeValue =
    line2.slice(0, 10) +
    line2.slice(13, 20) +
    line2.slice(21, 43);

  const compositeCheck = validateMrzCheckDigit(
    compositeValue,
    line2[43]
  );

  return {
    detected: true,
    format: "TD3" as const,
    surname: field(surname),
    givenNames: field(givenNames),
    countryCode: field(countryCode),
    dateOfBirth: field(parseMrzDate(birthRaw, "birth")),
    dateOfExpiry: field(parseMrzDate(expiryRaw, "expiry")),
    sex: field(
      sexChar === "M" || sexChar === "F" ? sexChar : null
    ),
    checkDigits: {
      documentNumber: documentCheck,
      dateOfBirth: birthCheck,
      dateOfExpiry: expiryCheck,
      composite: compositeCheck,
    },
  };
}

type VisualRow = {
  text: string;
  top: number;
  left: number;
  words: OcrWord[];
};

/**
 * Flatten overlay rows while preserving their positions.
 * Rows are sorted by vertical position because OCR.space does not
 * guarantee that TextOverlay.Lines are returned in reading order.
 */
function getVisualRows(overlay: OverlayPage[]): VisualRow[] {
  return overlay
    .flatMap((page) =>
      page.lines.map((line) => {
        const words = line.Words ?? [];
        const validTops = words
          .map((word) => word.Top)
          .filter((value): value is number => Number.isFinite(value));

        const validLefts = words
          .map((word) => word.Left)
          .filter((value): value is number => Number.isFinite(value));

        return {
          text: cleanValue(
            words.map((word) => word.WordText ?? "").join(" ")
          ) ?? cleanValue(line.LineText) ?? "",
          top: validTops.length
            ? Math.min(...validTops)
            : line.MinTop ?? 0,
          left: validLefts.length ? Math.min(...validLefts) : 0,
          words,
        };
      })
    )
    .filter((row) => row.text.length > 0)
    .sort((a, b) => a.top - b.top);
}

function rowText(row: VisualRow): string {
  return row.text.replace(/\s+/g, " ").trim();
}

function isNameCandidate(value: string): boolean {
  return (
    /^[A-Z][A-Z '-]{1,35}$/i.test(value) &&
    !/\b(PASSPORT|ISLAMIC|REPUBLIC|PAK|PAKISTAN|PAKISTANI|NATIONALITY|SURNAME|GIVEN|NAMES?|FAMILY|FIRST|LAST|DATE|BIRTH|SEX|EXPIRY|ISSUE|AUTHORITY|COUNTRY|CODE|TYPE)\b/i.test(
      value
    ) &&
    !/\d/.test(value)
  );
}

function extractLabeledName(
  rows: VisualRow[],
  labelPattern: RegExp
): { labelRow: VisualRow | null; value: string | null } {
  const labelRow = rows.find((row) => labelPattern.test(rowText(row))) ?? null;
  if (!labelRow) return { labelRow: null, value: null };

  const text = rowText(labelRow);
  const labelMatch = labelPattern.exec(text);
  const inlineValue = labelMatch
    ? cleanValue(text.slice(labelMatch.index + labelMatch[0].length))
    : null;
  if (inlineValue && isNameCandidate(inlineValue)) {
    return { labelRow, value: inlineValue };
  }

  const nearbyName = rows
    .filter(
      (row) =>
        row.top > labelRow.top &&
        row.top - labelRow.top <= 45 &&
        Math.abs(row.left - labelRow.left) <= 160 &&
        isNameCandidate(rowText(row))
    )
    .sort((a, b) => a.top - b.top)[0];

  return { labelRow, value: nearbyName ? rowText(nearbyName) : null };
}

function extractCnicFromRow(row: VisualRow): string | null {
  const text = rowText(row);

  // First, handle the standard Pakistani CNIC format.
  const formatted = text.match(
    /(?:^|\D)(\d{5})\s*[-â€“â€”]?\s*(\d{7})\s*[-â€“â€”]?\s*(\d)(?!\d)/
  );

  if (formatted) {
    return `${formatted[1]}-${formatted[2]}-${formatted[3]}`;
  }

  // Handle OCR output where the number is returned without separators.
  const compact = text.match(/(?:^|\D)(\d{13})(?!\d)/);

  if (compact) {
    const value = compact[1];

    return `${value.slice(0, 5)}-${value.slice(5, 12)}-${value.slice(12)}`;
  }

  // Handle OCR.space splitting the CNIC into separate words.
  const words = (row.words ?? [])
    .map((word) => (word.WordText ?? "").replace(/\D/g, ""))
    .filter(Boolean);

  for (let i = 0; i < words.length; i += 1) {
    const first = words[i];
    const second = words[i + 1] ?? "";
    const third = words[i + 2] ?? "";

    if (
      first.length === 5 &&
      second.length === 7 &&
      third.length === 1
    ) {
      return `${first}-${second}-${third}`;
    }
  }

  return null;
}

function extractCnicFromOverlay(rows: VisualRow[]): string | null {
  // Prefer an explicitly labelled CNIC row.
  const labelledRows = rows.filter((row) =>
    /\b(CNIC|IDENTITY\s*(?:CARD)?\s*(?:NO|NUMBER)|NATIONAL\s*ID)\b/i.test(
      rowText(row)
    )
  );

  for (const row of labelledRows) {
    const cnic = extractCnicFromRow(row);
    if (cnic) return cnic;
  }

  // Pakistani passport layouts commonly place the CNIC
  // alongside or immediately around the date-of-birth field.
  const dateRows = rows
    .filter((row) => {
      const date = parseVisibleDate(rowText(row));
      return date.iso !== null;
    })
    .sort((a, b) => a.top - b.top);

  for (const dateRow of dateRows) {
    // Check the DOB row first.
    const directMatch = extractCnicFromRow(dateRow);
    if (directMatch) return directMatch;

    // OCR.space can separate the DOB and CNIC into adjacent
    // overlay rows even when they appear on the same visual line.
    const nearbyRows = rows
      .filter(
        (row) =>
          row !== dateRow &&
          Math.abs(row.top - dateRow.top) <= 30
      )
      .sort(
        (a, b) =>
          Math.abs(a.top - dateRow.top) -
          Math.abs(b.top - dateRow.top)
      );

    for (const nearbyRow of nearbyRows) {
      const cnic = extractCnicFromRow(nearbyRow);
      if (cnic) return cnic;
    }
  }

  return null;
}


function extractIssuingAuthorityFromOverlay(
  rows: VisualRow[],
  dateOfIssue: PassportDate
): string | null {
  if (!dateOfIssue.iso) return null;

  const issueDateRow = rows.find((row) => {
    const parsed = parseVisibleDate(rowText(row));
    return parsed.iso === dateOfIssue.iso;
  });

  if (!issueDateRow) return null;

  // First preference: an explicit issuing-authority label.
  const labelledRows = rows.filter((row) =>
    /\b(ISSUING\s+AUTHORITY|AUTHORITY|ISSUED\s+BY)\b/i.test(
      rowText(row)
    )
  );

  for (const row of labelledRows) {
    const text = rowText(row);

    const match = text.match(
      /\b(?:ISSUING\s+AUTHORITY|AUTHORITY|ISSUED\s+BY)\b\s*[:\-]?\s*(.+)$/i
    );

    if (match?.[1]) {
      const value = cleanValue(match[1]);

      if (
        value &&
        !/\b(PAKISTANI|NATIONALITY|DATE|DOB|EXPIRY)\b/i.test(value)
      ) {
        return value;
      }
    }
  }

  // Fallback for the supplied passport layout:
  // PAKISTAN appears beside or immediately below the issue-date field.
  const nearbyRows = rows
    .filter(
      (row) =>
        Math.abs(row.top - issueDateRow.top) <= 35
    )
    .sort(
      (a, b) =>
        Math.abs(a.top - issueDateRow.top) -
        Math.abs(b.top - issueDateRow.top)
    );

  for (const row of nearbyRows) {
    const text = rowText(row);

    if (/\bPAKISTAN\b/i.test(text)) {
      return "PAKISTAN";
    }
  }

  return null;
}

function extractVisualFields(
  rawText: string,
  overlay: OverlayPage[]
) {
  const rows = getVisualRows(overlay);
  const rawLines = getLines(rawText);

  // Use overlay data only when it contains useful word coordinates.
  const hasCoordinates = rows.some((row) =>
    row.words.some(
      (word) =>
        Number.isFinite(word.Left) &&
        Number.isFinite(word.Top)
    )
  );

  if (!hasCoordinates) {
    return {
      surname: null,
      givenNames: null,
      nationality: null,
      dateOfBirth: parseVisibleDate(null),
      placeOfBirth: null,
      dateOfIssue: parseVisibleDate(null),
      dateOfExpiry: parseVisibleDate(null),
      cnicNumber: null,
      countryCode: null,
    };
  }

  // The supplied passport layout places the biodata rows below
  // the header and above the two MRZ rows.
  const visualRows = rows.filter(
    (row) => row.top >= 65 && row.top < 330
  );

  const dateRows = visualRows
    .map((row) => ({
      row,
      date: parseVisibleDate(rowText(row)),
    }))
    .filter((item) => item.date.iso !== null)
    .sort((a, b) => a.row.top - b.row.top);

  const nationalityRow = visualRows.find((row) =>
    /\bPAKISTANI\b/i.test(rowText(row))
  );

  const nameRows = visualRows.filter((row) => isNameCandidate(rowText(row)));
  const surnameLabel = extractLabeledName(
    visualRows,
    /\b(?:SURNAME|FAMILY(?:\s+NAME)?|LAST(?:\s+NAME)?)\b/i
  );
  const givenNamesLabel = extractLabeledName(
    visualRows,
    /\b(?:GIVEN(?:\s+NAMES?)?|FIRST(?:\s+NAMES?)?|FORENAMES?)\b/i
  );
  const nameRowBeforeGivenLabel = givenNamesLabel.labelRow
    ? [...nameRows]
        .reverse()
        .find((row) => row.top < givenNamesLabel.labelRow!.top)
    : nameRows[0];
  const surname =
    surnameLabel.value ??
    (nameRowBeforeGivenLabel ? rowText(nameRowBeforeGivenLabel) : null);
  const givenNames =
    givenNamesLabel.value ??
    nameRows.find((row) => rowText(row) !== surname)?.text ??
    null;

  const placeRow = visualRows.find((row) =>
    /\b[A-Z][A-Z .'-]{2,}\s*,?\s*PAK\b/i.test(rowText(row))
  );

  const placeOfBirth = placeRow
    ? rowText(placeRow)
        .replace(/,\s*PAK$/i, "")
        .replace(/\s+PAK$/i, "")
        .trim()
    : null;

  const countryRow = rows.find((row) =>
    /\bPAK\b/.test(rowText(row)) &&
    row.top >= 35 &&
    row.top < 70
  );

  const countryCode = countryRow
    ? "PAK"
    : null;

    return {
      surname,
      givenNames,
      nationality: nationalityRow ? "PAKISTANI" : null,
      dateOfBirth: dateRows[0]?.date ?? parseVisibleDate(null),
      placeOfBirth,
      dateOfIssue: dateRows[1]?.date ?? parseVisibleDate(null),
      dateOfExpiry: dateRows[2]?.date ?? parseVisibleDate(null),
      cnicNumber: extractCnicFromOverlay(visualRows),
      issuingAuthority: extractIssuingAuthorityFromOverlay(
        visualRows,
        dateRows[1]?.date ?? parseVisibleDate(null)
      ),
      countryCode,
    };
}

export function parsePassportText(
  rawText: string,
  overlay: OverlayPage[]
): {
  extracted: PassportExtraction;
  warnings: ExtractionWarning[];
} {
  const warnings: ExtractionWarning[] = [];

  const visual = extractVisualFields(rawText, overlay);
  const mrz = parseMrz(rawText, overlay);

  const countryCode =
    visual.countryCode ??
    mrz.countryCode.value ??
    null;

  const surname =
    mrz.surname.value ??
    visual.surname ??
    null;

  const givenNames =
    mrz.givenNames.value ??
    visual.givenNames ??
    null;

  const nationality =
    visual.nationality ??
    (countryCode === "PAK" ? "PAKISTANI" : null);

  const dob =
    visual.dateOfBirth.iso
      ? visual.dateOfBirth
      : mrz.dateOfBirth.value ?? { raw: null, iso: null };

  const checks = Object.values(mrz.checkDigits);
  const failedMrzChecks = checks.some(
    (check) => check.available && check.passed === false
  );

  if (!mrz.detected) {
    warnings.push({
      code: "MRZ_NOT_DETECTED",
      message:
        "The passport machine-readable zone could not be confidently detected. Review the document image.",
    });
  } else if (failedMrzChecks) {
    warnings.push({
      code: "MRZ_CHECK_DIGIT_FAILED",
      message:
        "One or more MRZ check digits failed validation. Review the scanned passport before accepting extracted values.",
    });
  }

  if (!surname) {
    warnings.push({
      code: "SURNAME_NOT_DETECTED",
      message: "Passport surname was not detected.",
    });
  }

  if (!givenNames) {
    warnings.push({
      code: "GIVEN_NAMES_NOT_DETECTED",
      message: "Passport given names were not detected.",
    });
  }

  if (!dob.raw) {
    warnings.push({
      code: "DATE_OF_BIRTH_NOT_DETECTED",
      message: "Passport date of birth was not detected.",
    });
  } else if (!dob.iso) {
    warnings.push({
      code: "DATE_OF_BIRTH_NEEDS_REVIEW",
      message: "The date of birth was read but could not be validated.",
    });
  }

  const surnameMatches = compareNames(
    visual.surname,
    mrz.surname.value
  );

  const givenNamesMatch = compareNames(
    visual.givenNames,
    mrz.givenNames.value
  );

  const dobMatches =
    visual.dateOfBirth.iso && mrz.dateOfBirth.value?.iso
      ? visual.dateOfBirth.iso === mrz.dateOfBirth.value.iso
      : null;

  const countryMatches =
    visual.countryCode && mrz.countryCode.value
      ? visual.countryCode === mrz.countryCode.value
      : null;

  if (
    surnameMatches === false ||
    givenNamesMatch === false ||
    dobMatches === false ||
    countryMatches === false
  ) {
    warnings.push({
      code: "VISUAL_MRZ_MISMATCH",
      message:
        "Visual passport text and MRZ data do not fully match. Manual review is required.",
    });
  }

  const extracted: PassportExtraction = {
    surname: field(
      surname,
      surname && surnameMatches === false
        ? "needs_review"
        : undefined
    ),
    givenNames: field(
      givenNames,
      givenNames && givenNamesMatch === false
        ? "needs_review"
        : undefined
    ),
    nationality: field(nationality),
    dateOfBirth: field(
      dob.raw ? dob : null,
      dob.raw && (!dob.iso || dobMatches === false)
        ? "needs_review"
        : undefined
    ),
  };

  return { extracted, warnings };
}

function providerMessage(
  value: string | string[] | undefined
): string | null {
  if (!value) return null;
  return Array.isArray(value) ? value.join("; ") : value;
}

export async function runOcrSpace(file: File): Promise<{
  rawText: string;
  textOverlay: OverlayPage[];
  engine: number;
  exitCode: string | number | null;
  pageCount: number;
  providerWarnings: string[];
  elapsedMs: number;
}> {
  const apiKey = process.env.OCR_SPACE_API_KEY;

  if (!apiKey) {
    throw new Error("OCR_NOT_CONFIGURED");
  }

  const engineValue = Number(process.env.OCR_SPACE_ENGINE ?? "2");
  const engine = engineValue === 3 ? 3 : 2;

  const timeoutValue = Number(
    process.env.OCR_SPACE_TIMEOUT_MS ?? "45000"
  );

  const timeoutMs =
    Number.isFinite(timeoutValue) && timeoutValue >= 5000
      ? Math.min(timeoutValue, 55000)
      : 45000;

  const form = new FormData();

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const blob = new Blob([await file.arrayBuffer()], {
    type: file.type,
  });

  form.append("file", blob, safeName);
  form.append("language", "eng");
  form.append("isOverlayRequired", "true");
  form.append("detectOrientation", "true");
  form.append("scale", "true");
  form.append("isTable", "false");
  form.append("OCREngine", String(engine));

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    timeoutMs
  );

  const startedAt = Date.now();

  try {
    const response = await fetch(OCR_SPACE_ENDPOINT, {
      method: "POST",
      headers: { apikey: apiKey },
      body: form,
      signal: controller.signal,
      cache: "no-store",
    });

    const payload = (await response
      .json()
      .catch(() => null)) as OcrSpaceResponse | null;

    if (!response.ok || !payload) {
      throw new Error("OCR_PROVIDER_REQUEST_FAILED");
    }

    const pages = Array.isArray(payload.ParsedResults)
      ? payload.ParsedResults
      : [];

    const rawText = pages
      .map((page) => page.ParsedText ?? "")
      .filter(Boolean)
      .join("\n\n")
      .trim();

    const textOverlay: OverlayPage[] = pages.map(
      (page, index) => ({
        page: index + 1,
        lines: page.TextOverlay?.Lines ?? [],
      })
    );

    const providerWarnings = pages
      .filter(
        (page) =>
          page.ErrorMessage ||
          page.ErrorDetails ||
          page.ErrorCode
      )
      .map(
        (page) =>
          providerMessage(page.ErrorMessage) ??
          providerMessage(page.ErrorDetails) ??
          `OCR page returned error code ${page.ErrorCode}.`
      );

    const topLevelError =
      providerMessage(payload.ErrorMessage) ??
      providerMessage(payload.ErrorDetails);

    if (topLevelError) {
      providerWarnings.push(topLevelError);
    }

    if (!rawText) {
      throw new Error("OCR_NO_TEXT");
    }

    return {
      rawText,
      textOverlay,
      engine,
      exitCode: payload.OCRExitCode ?? null,
      pageCount: pages.length,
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


