/**
 * F-1 start date timeline on the journey dashboard, so the student sees how much time is left
 * without opening the booking step. Pure: the math stays in ./startDateTimeline, this only reads
 * the journey facts and shapes them for the Case tracking box, the alert and the step gate.
 */

import type { AggregatedIssue } from "@/lib/case-strength/aggregate-issues";
import { parseDay } from "@/lib/journey/dashboard/personal";
import type { DashboardFact, DashboardTracking } from "@/lib/journey/dashboard/types";
import type { F1StartDateTimeline, F1VisaOutcome } from "./startDateTimeline";
import { F1_ESTIMATE_NOTE, F1_TIMELINE_HEADING, f1TimelineMessage, formatF1Date } from "./startDateTimelineCopy";

export interface F1JourneyFacts {
  visaOutcome: F1VisaOutcome | null;
  interviewDate: string | null;
  /** The booking step is marked done (the interview date itself may not be recorded). */
  interviewBooked: boolean;
}

interface JourneyLike {
  chapters?: { steps?: { step_key?: string; guide_data?: Record<string, unknown> }[] }[];
}

const OUTCOME: Record<string, F1VisaOutcome> = {
  approved: "approved",
  "221g": "administrative_processing",
  refused: "refused",
};

/**
 * What the journey itself knows. The outcome tool saves to the journey metadata, not to
 * `f1_journey_details`, so the metadata must be read or the dashboard would keep asking an
 * approved student to book. The booking step is found by its JSON block, never by its key.
 */
export function readF1JourneyFacts(
  data: JourneyLike,
  state: { completedSteps?: Set<string>; metadata?: Record<string, unknown> | null }
): F1JourneyFacts {
  const booking = (data.chapters ?? [])
    .flatMap((c) => c.steps ?? [])
    .find((s) => s.guide_data?.f1_start_date_timeline);
  const outcome = state.metadata?.interviewOutcome;
  const date = state.metadata?.interviewDate;
  return {
    visaOutcome: typeof outcome === "string" ? (OUTCOME[outcome] ?? null) : null,
    interviewDate: typeof date === "string" && date ? date : null,
    interviewBooked: Boolean(booking?.step_key && state.completedSteps?.has(booking.step_key)),
  };
}

/**
 * Steps that cannot be marked done until the program start date is saved: the I-20 step
 * (`guide_data.f1_program_start_date`) and the booking step, so a journey that passed the I-20
 * step before this rule existed is still asked.
 */
export function stepNeedsF1StartDate(data: JourneyLike | null | undefined, stepKey: string): boolean {
  const step = (data?.chapters ?? []).flatMap((c) => c.steps ?? []).find((s) => s.step_key === stepKey);
  return Boolean(step?.guide_data?.f1_program_start_date || step?.guide_data?.f1_start_date_timeline);
}

const STATUS_TEXT: Record<F1StartDateTimeline["status"], string> = {
  no_start_date: "Not added",
  too_early: "Too early",
  interview_booked: "Booked",
  on_track: "On track",
  tight: "Time is tight",
  start_date_at_risk: "At risk",
  start_date_passed: "Passed",
  visa_approved: "Approved",
  refused: "Refused",
};

const compact = (list: (DashboardFact | null)[]) => list.filter((f): f is DashboardFact => f !== null);

/**
 * Case tracking stages for an F-1 journey: start date, interview, result. The generic stages
 * (USCIS petition, NVC, medical) do not exist for a student visa.
 */
export function buildF1Tracking(
  t: F1StartDateTimeline,
  facts: F1JourneyFacts,
  loadState: "loading" | "ready" | "error"
): DashboardTracking {
  const d = t.dates;
  const outcome = facts.visaOutcome;
  const decided = outcome === "approved" || outcome === "refused";
  const interviewDone = outcome !== null;
  const booked = facts.interviewBooked || Boolean(facts.interviewDate);
  const starts: DashboardFact | null = d ? { label: "Program starts", value: formatF1Date(d.programStartDate) } : null;
  const alert = t.status === "start_date_at_risk" || t.status === "start_date_passed";

  return {
    stages: [
      {
        key: "i20",
        label: "Start date",
        title: "Program start date",
        status: d && (booked || interviewDone) ? "done" : "current",
        statusText: loadState === "ready" ? STATUS_TEXT[t.status] : undefined,
        tone: alert ? "alert" : t.status === "on_track" || t.status === "visa_approved" ? "ok" : "wait",
        date: (d && parseDay(d.programStartDate)) || undefined,
        facts: d
          ? compact([
              t.basis === "booking" ? { label: "Recommended to book by", value: formatF1Date(d.latestSafeBookingDate) } : null,
              t.basis === "booking" ? { label: "Latest estimated booking date", value: formatF1Date(d.lastPossibleBookingDate) } : null,
              { label: "Earliest U.S. entry", value: formatF1Date(d.earliestEntryDate) },
            ])
          : [],
        note:
          loadState === "loading"
            ? "Loading your program start date..."
            : loadState === "error"
              ? "We could not load your program start date. Refresh the page to try again."
              : d
                ? t.basis === "booking"
                  ? F1_ESTIMATE_NOTE
                  : undefined
                : "This fills in once you save the date in your I-20 step.",
        links: [],
      },
      {
        key: "interview",
        label: "Interview",
        title: "Visa interview",
        status: interviewDone ? "done" : booked ? "current" : "next",
        statusText: booked && !interviewDone ? "Booked" : undefined,
        tone: booked && !interviewDone ? "wait" : undefined,
        date: (facts.interviewDate && parseDay(facts.interviewDate)) || undefined,
        facts: compact([
          starts,
          d && !interviewDone ? { label: "Recommended to interview by", value: formatF1Date(d.latestSafeInterviewDate) } : null,
        ]),
        links: [],
      },
      {
        key: "result",
        label: "Result",
        title:
          outcome === "approved"
            ? "Visa approved"
            : outcome === "refused"
              ? "Visa refused"
              : outcome
                ? "221(g) notice"
                : "Awaiting result",
        status: decided ? "done" : interviewDone ? "current" : "next",
        statusText: outcome === "approved" ? "Approved" : outcome === "refused" ? "Refused" : outcome ? "221(g)" : undefined,
        tone: outcome === "approved" ? "ok" : outcome ? "alert" : undefined,
        facts: compact([
          starts,
          d && outcome === "approved" ? { label: "Earliest U.S. entry", value: formatF1Date(d.earliestEntryDate) } : null,
        ]),
        links: [],
      },
    ],
    currentIndex: interviewDone ? 2 : booked ? 1 : 0,
    receipt: null,
    ap: null,
  };
}

/** Alert for the dashboard banner, only when the start date is in danger. Opens the I-20 step. */
export function f1TimelineAlert(
  t: F1StartDateTimeline,
  interviewDate: string | null,
  data: JourneyLike
): AggregatedIssue | null {
  const critical = t.status === "start_date_at_risk" || t.status === "start_date_passed";
  if (!critical && t.status !== "tight") return null;
  const chapters = data.chapters ?? [];
  const asksDate = (s: { guide_data?: Record<string, unknown> }) => Boolean(s.guide_data?.f1_program_start_date);
  const chapterIdx = chapters.findIndex((c) => c.steps?.some(asksDate));
  if (chapterIdx < 0) return null;
  const stepIdx = chapters[chapterIdx].steps!.findIndex(asksDate);
  return {
    level: critical ? "critical" : "warning",
    // The title is part of the dismissal id, so a worse status shows again after a dismissal.
    title: F1_TIMELINE_HEADING[t.status],
    hint: f1TimelineMessage(t, interviewDate),
    stepKey: "__f1_timeline__",
    stepName: "I-20 start date",
    stepNumber: 0,
    chapterIdx,
    stepIdx,
  };
}
