/**
 * F-1 facts for the reminder engine (lib/notifications). The program start date lives in
 * `f1_journey_details`, not in the journey metadata the engine reads, so this turns it into
 * metadata-style keys that the `f1_*` entries of REMINDER_REGISTRY trigger on. A date key is
 * present only while its reminders make sense; the flags stop reminders already scheduled.
 */

import f1Journey from "@/data/visa-category/f-1.json";
import { readF1JourneyFacts } from "./dashboardTimeline";
import { f1StartDateTimeline, type F1VisaOutcome } from "./startDateTimeline";

export interface F1DetailsRow {
  program_start_date?: string | null;
  interview_date?: string | null;
  visa_outcome?: string | null;
}

export function f1ReminderMetadata(
  row: F1DetailsRow | null | undefined,
  completedSteps: Set<string>,
  metadata: Record<string, unknown>
): Record<string, string> {
  const facts = readF1JourneyFacts(f1Journey as never, { completedSteps, metadata });
  const outcome = facts.visaOutcome ?? (row?.visa_outcome as F1VisaOutcome | null | undefined) ?? null;
  const booked = facts.interviewBooked || Boolean(facts.interviewDate ?? row?.interview_date);
  const approved = outcome === "approved";
  const decided = approved || outcome === "refused" || outcome === "withdrawn";
  const canStillBook = !booked && (outcome === null || outcome === "pending");
  const dates = f1StartDateTimeline({ programStartDate: row?.program_start_date }).dates;

  return {
    ...(canStillBook ? {} : { f1BookingClosed: "true" }),
    ...(decided ? { f1VisaDecided: "true" } : {}),
    ...(approved ? {} : { f1VisaNotApproved: "true" }),
    ...(dates && canStillBook
      ? { f1SafeBookingDate: dates.latestSafeBookingDate, f1LastBookingDate: dates.lastPossibleBookingDate }
      : {}),
    ...(dates && !decided ? { f1StartDateAwaitingVisa: dates.programStartDate } : {}),
    ...(dates && approved ? { f1StartDateWithVisa: dates.programStartDate } : {}),
  };
}
