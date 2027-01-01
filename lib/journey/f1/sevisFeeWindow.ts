/**
 * F-1 SEVIS fee validity window (docs/rahvana-f1-implementation.md, Chapter 3 "Booking logic").
 *
 * The SEVIS I-901 fee receipt is used for the visa application for 365 days after payment.
 * When the window is close to expiring, the booking step warns the applicant to book sooner.
 *
 * Pure functions only: no I/O, no React. Dates are compared as UTC calendar days so a payment
 * made late in the day does not shift by a day depending on the viewer's timezone.
 */

import { MS_PER_DAY, isoDay, utcDay } from "./dateOnly";

/** Days a SEVIS fee payment stays usable for the visa application. */
export const F1_SEVIS_FEE_VALID_DAYS = 365;

/**
 * Days before expiry at which the booking step starts warning. Product choice (not from the
 * doc): 30 days gives time to book and attend. Change here only; the tests read this constant.
 */
export const F1_SEVIS_FEE_WARN_DAYS = 30;

export type SevisFeeWindowStatus = "not_paid" | "valid" | "expiring" | "expired";

export interface SevisFeeWindow {
  status: SevisFeeWindowStatus;
  /** Expiry date as YYYY-MM-DD (UTC calendar day), or null when no valid payment date. */
  expiresOn: string | null;
  /** Whole days from today to expiry (negative once expired), or null when not paid. */
  daysLeft: number | null;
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
