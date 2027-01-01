/** User-facing copy for the F-1 start date timeline, shared by the booking step and the dashboard. */

import { utcDay } from "./dateOnly";
import type { F1StartDateTimeline } from "./startDateTimeline";

export const formatF1Date = (iso: string) => {
  const ts = utcDay(iso);
  if (ts == null) return iso;
  return new Date(ts).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
};

export const F1_TIMELINE_HEADING: Record<F1StartDateTimeline["status"], string> = {
  no_start_date: "Add your I-20 program start date",
  too_early: "Too early for a visa",
  interview_booked: "Interview booked",
  on_track: "On track",
  tight: "Time is tight",
  start_date_at_risk: "Start date at risk",
  start_date_passed: "Program start date has passed",
  visa_approved: "Visa approved",
  refused: "Start date planning paused",
};

/** Shown wherever booking dates are listed: they are our estimates, not U.S. government dates. */
export const F1_ESTIMATE_NOTE = "Booking dates are estimates to help you plan, not official deadlines.";

/** Main sentence for a computed timeline. */
export function f1TimelineMessage(t: F1StartDateTimeline, interviewDate: string | null): string {
  const d = t.dates;
  if (!d) return "Enter the program start date shown on your I-20 to see when we recommend booking your interview.";
  const start = formatF1Date(d.programStartDate);
  switch (t.status) {
    case "too_early":
      return t.basis === "interview" && interviewDate
        ? `Your interview on ${formatF1Date(interviewDate)} is before ${formatF1Date(d.issuanceWindowOpens)}, the first day an F-1 visa can be issued for a ${start} start. Choose a later date.`
        : `An F-1 visa can be issued from ${formatF1Date(d.issuanceWindowOpens)}, 365 days before your ${start} start. Choose an interview on or after that date.`;
    case "interview_booked":
      return `We recommend an interview on or before ${formatF1Date(d.latestSafeInterviewDate)}, which leaves room for possible further review. By our estimate, an interview after ${formatF1Date(d.latestInterviewDate)} may be too late for your ${start} start. After the interview, record your outcome in your roadmap.`;
    case "on_track":
      return t.basis === "interview" && interviewDate
        ? `Your interview on ${formatF1Date(interviewDate)} leaves time for passport return, travel and possible further review before ${start}.`
        : `We recommend booking your interview by ${formatF1Date(d.latestSafeBookingDate)}. This leaves room for passport return, travel and possible further review before ${start}.`;
    case "tight":
      if (t.basis === "administrative_processing")
        return `Your case is in further review, which has no fixed end date. To start on ${start}, your passport should be back by about ${formatF1Date(d.latestInterviewDate)}. Keep your DSO informed.`;
      return t.basis === "interview" && interviewDate
        ? `Your interview on ${formatF1Date(interviewDate)} leaves enough time only if there is no further review. Keep your DSO informed.`
        : `Our recommended booking date (${formatF1Date(d.latestSafeBookingDate)}) has passed, so book as soon as you can. The latest estimated booking date is ${formatF1Date(d.lastPossibleBookingDate)}. If your case goes into further review, you may miss your ${start} start.`;
    case "start_date_at_risk":
      if (t.basis === "administrative_processing")
        return `Your case is still in further review and there may not be enough time left for passport return and travel before ${start}. Talk to your DSO about a later start date.`;
      return t.basis === "interview" && interviewDate
        ? `Your interview on ${formatF1Date(interviewDate)} may be too late. By our estimate, it should be on or before ${formatF1Date(d.latestInterviewDate)} to leave time for passport return and travel before ${start}. Talk to your DSO about a later start date.`
        : `Even with no further review, an interview booked now may not leave enough time before ${start}. Talk to your DSO about a later start date.`;
    case "start_date_passed":
      return `Your program start date (${start}) has passed. Contact your DSO about a new start date and an updated I-20.`;
    case "visa_approved":
      return `You may enter the U.S. from ${formatF1Date(d.earliestEntryDate)}, 30 days before your ${start} start. Entering earlier is not allowed on an F-1 visa.`;
    case "refused":
      return "Your visa was refused, so the start date plan no longer applies. Talk to your DSO about your I-20 and next steps.";
    default:
      return "";
  }
}
