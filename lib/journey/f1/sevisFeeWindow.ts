/**
 * F-1 SEVIS fee validity window (docs/rahvana-f1-implementation.md, Chapter 3 "Booking logic").
 *
 * The SEVIS I-901 fee receipt is used for the visa application for 365 days after payment.
 * When the window is close to expiring, the booking step warns the applicant to book sooner.
 *
 * Pure functions only: no I/O, no React. Dates are compared as UTC calendar days so a payment
 * made late in the day does not shift by a day depending on the viewer's timezone.
 */

/** Days a SEVIS fee payment stays usable for the visa application. */
export const F1_SEVIS_FEE_VALID_DAYS = 365;

/**
 * Days before expiry at which the booking step starts warning. Product choice (not from the
 * doc): 30 days gives time to book and attend. Change here only; the tests read this constant.
 */
export const F1_SEVIS_FEE_WARN_DAYS = 30;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type SevisFeeWindowStatus = "not_paid" | "valid" | "expiring" | "expired";

export interface SevisFeeWindow {
  status: SevisFeeWindowStatus;
  /** Expiry date as YYYY-MM-DD (UTC calendar day), or null when no valid payment date. */
  expiresOn: string | null;
  /** Whole days from today to expiry (negative once expired), or null when not paid. */
  daysLeft: number | null;
}

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Parses a YYYY-MM-DD string or a Date into a UTC midnight timestamp, or null when invalid. */
function utcDay(value: string | Date | null | undefined): number | null {
  if (value == null) return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  }
  const match = DATE_ONLY.exec(value.trim());
  if (!match) return null;
  const [, y, m, d] = match;
  const ts = Date.UTC(Number(y), Number(m) - 1, Number(d));
  const back = new Date(ts);
  // Reject impossible dates such as 2026-02-31 (Date.UTC would roll them over).
  if (back.getUTCFullYear() !== Number(y) || back.getUTCMonth() !== Number(m) - 1 || back.getUTCDate() !== Number(d)) {
    return null;
  }
  return ts;
}

function isoDay(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

/**
 * Status of the SEVIS fee window.
 *
 * - `not_paid`: no valid payment date was recorded (or the date is unreadable). The booking
 *   step should ask for the receipt, not show an expiry.
 * - `valid`: more than F1_SEVIS_FEE_WARN_DAYS days left.
 * - `expiring`: 0 to F1_SEVIS_FEE_WARN_DAYS days left (inclusive). Warn the applicant.
 * - `expired`: the window has closed. The fee must be paid again before the visa application.
 */
export function sevisFeeWindow(
  paidOn: string | Date | null | undefined,
  today: Date = new Date()
): SevisFeeWindow {
  const paid = utcDay(paidOn);
  const now = utcDay(today);
  if (paid == null || now == null) {
    return { status: "not_paid", expiresOn: null, daysLeft: null };
  }

  const expires = paid + F1_SEVIS_FEE_VALID_DAYS * MS_PER_DAY;
  const daysLeft = Math.round((expires - now) / MS_PER_DAY);

  let status: SevisFeeWindowStatus;
  if (daysLeft < 0) status = "expired";
  else if (daysLeft <= F1_SEVIS_FEE_WARN_DAYS) status = "expiring";
  else status = "valid";

  return { status, expiresOn: isoDay(expires), daysLeft };
}
