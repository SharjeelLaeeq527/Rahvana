/**
 * F-1 start date timeline (docs/rahvana-f1-implementation.md, Chapter 3 "timelineEstimator").
 *
 * Works BACKWARD from the program start date on the I-20 and tells the applicant by when the
 * visa interview must be booked and held so the visa can be issued, the passport returned and the
 * trip made before the program starts.
 *
 * Separate from the IR-1 engine (`lib/ir1-engine/timelineEstimator.ts`) on purpose: that engine
 * counts FORWARD from a filing date through USCIS, NVC and the immigrant visa queue. None of
 * those phases exist for F-1, and the IR-1 math is left untouched.
 *
 * Pure functions only: no I/O, no React. Dates are UTC calendar days (see ./dateOnly).
 *
 * ── The formula (one chain, every date derived the same way) ──────────────────────────────────
 *
 *   P                       = program start date on the I-20
 *   minimumLeadDays         = passportReturnDays + travelPrepDays
 *   safeLeadDays            = minimumLeadDays + adminProcessingRiskBufferDays
 *
 *   latestInterviewDate     = P - minimumLeadDays        (hard deadline, assumes no further review)
 *   latestSafeInterviewDate = P - safeLeadDays           (leaves room for 221(g) review)
 *   lastPossibleBookingDate = latestInterviewDate     - appointmentWaitDays
 *   latestSafeBookingDate   = latestSafeInterviewDate - appointmentWaitDays
 *
 * So each booking date is ALWAYS its interview date minus the appointment wait; the only
 * difference between the "safe" and the "last possible" pair is the administrative processing
 * risk buffer.
 *
 * ── Where each number comes from ──────────────────────────────────────────────────────────────
 *
 * - 365-day issuance window: State Department guidance of Feb 2023 (ICE SEVP Broadcast Message
 *   2305-01, May 2, 2023): an F or M visa can be issued up to 365 days before the program start
 *   date. Before that the limit was 120 days.
 * - 30-day entry window: 8 CFR 214.2(f)(5)(i); same broadcast: a student who tries to enter more
 *   than 30 days before the program start date may be found inadmissible by CBP.
 * - Administrative processing buffer (60 days): State Department says MOST 221(g) administrative
 *   processing is resolved within 60 days of the interview. It is NOT a processing time and NOT a
 *   guarantee; some cases take longer and most cases have none. It is a configurable RISK BUFFER.
 * - Passport return (14 days) and travel prep (7 days): estimates / product choices, not official
 *   figures (courier return is commonly 5-10 working days after approval).
 * - Appointment wait: changes month to month and per post. Callers should pass the current value
 *   from travel.state.gov; the default is a conservative fallback, flagged as such in the output.
 */

import { MS_PER_DAY, daysBetween, isoDay, utcDay } from "./dateOnly";

export interface F1TimelineConfig {
  /** Days before the program start date from which the visa can be issued (DOS, Feb 2023). */
  issuanceWindowDays: number;
  /** Days before the program start date from which an initial student may enter (8 CFR 214.2(f)(5)(i)). */
  entryWindowDays: number;
  /** Estimate: approval to passport back in hand (courier). */
  passportReturnDays: number;
  /** Product choice: passport back in hand to boarding the flight. */
  travelPrepDays: number;
  /**
   * Risk buffer for 221(g) administrative processing. NOT a processing time: the State
   * Department's own wording is that most cases resolve within 60 days, with no guarantee.
   * Set to 0 to plan for the no-review case only.
   */
  adminProcessingRiskBufferDays: number;
  /** Fallback appointment wait when the caller does not pass the current one. */
  defaultAppointmentWaitDays: number;
}

export const F1_TIMELINE_DEFAULTS: Readonly<F1TimelineConfig> = Object.freeze({
  issuanceWindowDays: 365,
  entryWindowDays: 30,
  passportReturnDays: 14,
  travelPrepDays: 7,
  adminProcessingRiskBufferDays: 60,
  defaultAppointmentWaitDays: 45,
});

/**
 * - `no_start_date`: no readable program start date. Ask for the I-20 date, show nothing else.
 * - `too_early`: a slot booked today would land before the 365-day issuance window opens. Not a
 *   problem, just wait (or book a later date).
 * - `interview_booked`: the interview is booked but its date is not recorded, so booking deadlines
 *   no longer apply and the interview date itself cannot be judged.
 * - `on_track`: there is still time to book (or the booked interview leaves) room for the
 *   administrative processing risk buffer.
 * - `tight`: the safe date has passed but the hard deadline has not. Fine if there is no further
 *   review; a 221(g) would likely push past the start date.
 * - `start_date_at_risk`: even with no further review, the remaining time is shorter than the
 *   appointment wait + passport return + travel prep. Talk to the DSO about a later start date.
 * - `start_date_passed`: the program start date is today or earlier and no visa is recorded.
 * - `visa_approved`: visa issued; only the entry window matters now.
 * - `refused`: the visa was refused; the start date math no longer applies.
 */
export type F1TimelineStatus =
  | "no_start_date"
  | "too_early"
  | "interview_booked"
  | "on_track"
  | "tight"
  | "start_date_at_risk"
  | "start_date_passed"
  | "visa_approved"
  | "refused";

export type F1VisaOutcome =
  | "pending"
  | "approved"
  | "refused"
  | "administrative_processing"
  | "withdrawn";

export interface F1TimelineInput {
  /** I-20 program start date, YYYY-MM-DD. */
  programStartDate: string | null | undefined;
  /** Booked (or held) interview date, YYYY-MM-DD, when known. */
  interviewDate?: string | null;
  /** The interview is booked, even when its date is not recorded. */
  interviewBooked?: boolean;
  /** Current appointment wait for the applicant's post, in days (from travel.state.gov). */
  appointmentWaitDays?: number | null;
  visaOutcome?: F1VisaOutcome | null;
  /** Overrides for any of the buffers. Invalid values fall back to the default. */
  config?: Partial<F1TimelineConfig>;
  today?: Date;
}

export interface F1TimelineDates {
  programStartDate: string;
  /** First day the visa can be issued. */
  issuanceWindowOpens: string;
  /** First day the student may enter the U.S. */
  earliestEntryDate: string;
  latestSafeInterviewDate: string;
  latestInterviewDate: string;
  latestSafeBookingDate: string;
  lastPossibleBookingDate: string;
}

export interface F1StartDateTimeline {
  status: F1TimelineStatus;
  /** Which input drove the status. */
  basis: "none" | "booking" | "interview" | "administrative_processing" | "outcome";
  dates: F1TimelineDates | null;
  /** Days from today; negative once the date has passed. null without a start date. */
  daysUntil: {
    programStart: number;
    latestSafeBooking: number;
    lastPossibleBooking: number;
  } | null;
  appointmentWaitDays: number;
  appointmentWaitSource: "provided" | "default";
  config: F1TimelineConfig;
}

function cleanDays(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.round(value) : fallback;
}

/** Defaults merged with valid overrides (non-negative finite numbers only). */
export function resolveF1TimelineConfig(overrides?: Partial<F1TimelineConfig>): F1TimelineConfig {
  const d = F1_TIMELINE_DEFAULTS;
  const o = overrides ?? {};
  return {
    issuanceWindowDays: cleanDays(o.issuanceWindowDays, d.issuanceWindowDays),
    entryWindowDays: cleanDays(o.entryWindowDays, d.entryWindowDays),
    passportReturnDays: cleanDays(o.passportReturnDays, d.passportReturnDays),
    travelPrepDays: cleanDays(o.travelPrepDays, d.travelPrepDays),
    adminProcessingRiskBufferDays: cleanDays(o.adminProcessingRiskBufferDays, d.adminProcessingRiskBufferDays),
    defaultAppointmentWaitDays: cleanDays(o.defaultAppointmentWaitDays, d.defaultAppointmentWaitDays),
  };
}

export function f1StartDateTimeline(input: F1TimelineInput): F1StartDateTimeline {
  const config = resolveF1TimelineConfig(input.config);
  const waitProvided =
    typeof input.appointmentWaitDays === "number" &&
    Number.isFinite(input.appointmentWaitDays) &&
    input.appointmentWaitDays >= 0;
  const appointmentWaitDays = waitProvided
    ? Math.round(input.appointmentWaitDays as number)
    : config.defaultAppointmentWaitDays;
  const base = {
    appointmentWaitDays,
    appointmentWaitSource: (waitProvided ? "provided" : "default") as "provided" | "default",
    config,
  };

  const start = utcDay(input.programStartDate);
  const now = utcDay(input.today ?? new Date());
  if (start == null || now == null) {
    return { status: "no_start_date", basis: "none", dates: null, daysUntil: null, ...base };
  }

  const minus = (days: number) => start - days * MS_PER_DAY;
  const minimumLead = config.passportReturnDays + config.travelPrepDays;
  const safeLead = minimumLead + config.adminProcessingRiskBufferDays;

  const issuanceOpens = minus(config.issuanceWindowDays);
  const latestInterview = minus(minimumLead);
  const latestSafeInterview = minus(safeLead);
  const lastPossibleBooking = latestInterview - appointmentWaitDays * MS_PER_DAY;
  const latestSafeBooking = latestSafeInterview - appointmentWaitDays * MS_PER_DAY;

  const dates: F1TimelineDates = {
    programStartDate: isoDay(start),
    issuanceWindowOpens: isoDay(issuanceOpens),
    earliestEntryDate: isoDay(minus(config.entryWindowDays)),
    latestSafeInterviewDate: isoDay(latestSafeInterview),
    latestInterviewDate: isoDay(latestInterview),
    latestSafeBookingDate: isoDay(latestSafeBooking),
    lastPossibleBookingDate: isoDay(lastPossibleBooking),
  };
  const daysUntil = {
    programStart: daysBetween(now, start),
    latestSafeBooking: daysBetween(now, latestSafeBooking),
    lastPossibleBooking: daysBetween(now, lastPossibleBooking),
  };
  const result = (status: F1TimelineStatus, basis: F1StartDateTimeline["basis"]): F1StartDateTimeline => ({
    status,
    basis,
    dates,
    daysUntil,
    ...base,
  });

  // 1. A recorded outcome decides first.
  if (input.visaOutcome === "approved") return result("visa_approved", "outcome");
  if (input.visaOutcome === "refused") return result("refused", "outcome");
  if (now >= start) return result("start_date_passed", "none");

  // 2. In further review: the interview is done, so only passport return + travel prep remain,
  //    and the review itself has no end date. Never "on_track" while it is open.
  if (input.visaOutcome === "administrative_processing") {
    return result(now > latestInterview ? "start_date_at_risk" : "tight", "administrative_processing");
  }

  // 3. Interview date known: judge the date itself, not today.
  const interview = utcDay(input.interviewDate ?? null);
  if (interview != null) {
    if (interview < issuanceOpens) return result("too_early", "interview");
    if (interview <= latestSafeInterview) return result("on_track", "interview");
    if (interview <= latestInterview) return result("tight", "interview");
    return result("start_date_at_risk", "interview");
  }

  // 4. Booked, date unknown: never tell the student to book again.
  if (input.interviewBooked) return result("interview_booked", "none");

  // 5. Not booked yet: judge today against the booking deadlines.
  if (now + appointmentWaitDays * MS_PER_DAY < issuanceOpens) return result("too_early", "booking");
  if (now <= latestSafeBooking) return result("on_track", "booking");
  if (now <= lastPossibleBooking) return result("tight", "booking");
  return result("start_date_at_risk", "booking");
}
