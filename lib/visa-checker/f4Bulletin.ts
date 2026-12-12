import fs from "fs";
import path from "path";

export type F4ChargeabilityArea = "All" | "China" | "India" | "Mexico" | "Philippines";

export interface VisaBulletinSnapshot {
  month: string;
  finalActionDates?: {
    family?: Record<string, Record<string, string>>;
  };
  datesForFiling?: {
    family?: Record<string, Record<string, string>>;
  };
}

export interface F4ChartComparison {
  raw: string;
  isoDate: string | null;
  displayDate: string;
  isCurrent: boolean;
  isUnavailable: boolean;
  daysBehind: number | null;
}

export type F4BulletinOverallStatus =
  | "final_action_current"
  | "filing_date_current"
  | "waiting"
  | "unavailable"
  | "no_priority_date";

export interface F4BulletinEvaluation {
  bulletinMonth: string;
  bulletinDisplay: string;
  chargeabilityArea: F4ChargeabilityArea;
  priorityDate: string | null;
  finalAction: F4ChartComparison;
  datesForFiling: F4ChartComparison;
  overallStatus: F4BulletinOverallStatus;
}

const MONTH_ABBR_TO_NUM: Record<string, string> = {
  JAN: "01",
  FEB: "02",
  MAR: "03",
  APR: "04",
  MAY: "05",
  JUN: "06",
  JUL: "07",
  AUG: "08",
  SEP: "09",
  OCT: "10",
  NOV: "11",
  DEC: "12",
};

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Maps user country or chargeability string to the Visa Bulletin F4 column. */
export function resolveF4ChargeabilityArea(country?: string | null): F4ChargeabilityArea {
  const norm = (country || "").trim().toLowerCase();
  if (norm === "china" || norm === "mainland china") return "China";
  if (norm === "india") return "India";
  if (norm === "mexico") return "Mexico";
  if (norm === "philippines") return "Philippines";
  return "All";
}

/** Parses tokens like "22OCT12" into ISO "2012-10-22". Returns null for "C" or "U". */
export function parseBulletinTokenToIso(token?: string | null): string | null {
  if (!token) return null;
  const clean = token.trim().toUpperCase();
  if (clean === "C" || clean === "U") return null;
  const match = clean.match(/^(\d{2})([A-Z]{3})(\d{2})$/);
  if (!match) return null;
  const [, day, monAbbr, yr] = match;
  const month = MONTH_ABBR_TO_NUM[monAbbr];
  if (!month) return null;
  const yearNum = Number(yr);
  const fullYear = yearNum <= 49 ? `20${yr}` : `19${yr}`;
  return `${fullYear}-${month}-${day}`;
}

export function formatIsoDateDisplay(isoDate: string): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const [, year, mon, day] = match;
  const monthIdx = Number(mon) - 1;
  const monthName = MONTH_NAMES[monthIdx] || mon;
  return `${monthName} ${Number(day)}, ${year}`;
}

export function formatBulletinMonthDisplay(monthKey: string): string {
  const match = monthKey.match(/^(\d{4})-(\d{2})$/);
  if (!match) return monthKey;
  const [, year, mon] = match;
  const monthName = MONTH_NAMES[Number(mon) - 1] || mon;
  return `${monthName} ${year}`;
}

function compareChart(rawToken: string | undefined, priorityDate: string | null): F4ChartComparison {
  const raw = (rawToken || "U").trim().toUpperCase();
  if (raw === "C") {
    return {
      raw,
      isoDate: null,
      displayDate: "Current",
      isCurrent: true,
      isUnavailable: false,
      daysBehind: 0,
    };
  }

  const isoDate = parseBulletinTokenToIso(raw);
  if (raw === "U" || !isoDate) {
    return {
      raw,
      isoDate: null,
      displayDate: "Unavailable",
      isCurrent: false,
      isUnavailable: true,
      daysBehind: null,
    };
  }

  const displayDate = formatIsoDateDisplay(isoDate);
  if (!priorityDate || !/^\d{4}-\d{2}-\d{2}$/.test(priorityDate)) {
    return {
      raw,
      isoDate,
      displayDate,
      isCurrent: false,
      isUnavailable: false,
      daysBehind: null,
    };
  }

  const pdMs = Date.parse(`${priorityDate}T00:00:00Z`);
  const cutoffMs = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(pdMs) || Number.isNaN(cutoffMs)) {
    return {
      raw,
      isoDate,
      displayDate,
      isCurrent: false,
      isUnavailable: false,
      daysBehind: null,
    };
  }

  const diffDays = Math.round((pdMs - cutoffMs) / (1000 * 60 * 60 * 24));
  // The Visa Bulletin covers priority dates EARLIER than the cutoff, so equal is not current.
  const isCurrent = diffDays < 0;
  return {
    raw,
    isoDate,
    displayDate,
    isCurrent,
    isUnavailable: false,
    daysBehind: isCurrent ? 0 : diffDays,
  };
}

let cachedBulletin: VisaBulletinSnapshot | null = null;

export function loadVisaBulletinSnapshot(): VisaBulletinSnapshot {
  if (cachedBulletin) return cachedBulletin;
  const filePath = path.resolve(process.cwd(), "backend", "data", "visa-checker-dates.json");
  const raw = fs.readFileSync(filePath, "utf-8");
  cachedBulletin = JSON.parse(raw) as VisaBulletinSnapshot;
  return cachedBulletin;
}

export function evaluateF4Bulletin(
  options: {
    priorityDate?: string | null;
    country?: string | null;
    bulletin?: VisaBulletinSnapshot;
  } = {}
): F4BulletinEvaluation {
  const bulletin = options.bulletin || loadVisaBulletinSnapshot();
  const area = resolveF4ChargeabilityArea(options.country);
  const pd =
    options.priorityDate && /^\d{4}-\d{2}-\d{2}$/.test(options.priorityDate.trim())
      ? options.priorityDate.trim()
      : null;

  const finalRaw = bulletin.finalActionDates?.family?.F4?.[area];
  const filingRaw = bulletin.datesForFiling?.family?.F4?.[area];

  const finalAction = compareChart(finalRaw, pd);
  const datesForFiling = compareChart(filingRaw, pd);

  let overallStatus: F4BulletinOverallStatus = "waiting";
  if (!pd) {
    overallStatus = "no_priority_date";
  } else if (finalAction.isUnavailable && datesForFiling.isUnavailable) {
    overallStatus = "unavailable";
  } else if (finalAction.isCurrent) {
    overallStatus = "final_action_current";
  } else if (datesForFiling.isCurrent) {
    overallStatus = "filing_date_current";
  }

  return {
    bulletinMonth: bulletin.month,
    bulletinDisplay: formatBulletinMonthDisplay(bulletin.month),
    chargeabilityArea: area,
    priorityDate: pd,
    finalAction,
    datesForFiling,
    overallStatus,
  };
}
