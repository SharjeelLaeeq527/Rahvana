"use client";

/**
 * F-1 start date timeline notice for the booking step (`step_3_f1_booking`, JSON block
 * `guide_data.f1_start_date_timeline`).
 *
 * Reads the I-20 program start date from the EXISTING `f1_journey_details.program_start_date`
 * column through `/api/journeys/[id]/f1-details` (no second date field anywhere), and lets the
 * student enter it there when it is missing. The math lives in
 * `lib/journey/f1/startDateTimeline.ts`.
 *
 * Shown only on an F-1 journey: the container returns null unless the journey environment's data
 * key is "f-1" (the API route also refuses non-F-1 journeys).
 */

import React, { useCallback, useEffect, useState } from "react";
import { useJourneyEnvironment } from "@/app/context/JourneyEnvironmentContext";
import {
  F1_TIMELINE_DEFAULTS,
  f1StartDateTimeline,
  type F1StartDateTimeline,
  type F1VisaOutcome,
} from "@/lib/journey/f1/startDateTimeline";
import { utcDay } from "@/lib/journey/f1/dateOnly";

const F1_DATA_KEY = "f-1";

interface F1DetailsSnapshot {
  programStartDate: string | null;
  interviewDate: string | null;
  visaOutcome: F1VisaOutcome | null;
}

type LoadState = "loading" | "ready" | "error";

// ─── Copy ─────────────────────────────────────────────────────────────────────

const fmt = (iso: string) => {
  const ts = utcDay(iso);
  if (ts == null) return iso;
  return new Date(ts).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
};

const TONE: Record<F1StartDateTimeline["status"], string> = {
  no_start_date: "border-line bg-surface text-default",
  too_early: "border-info bg-info-soft text-info",
  on_track: "border-success bg-success-soft text-success",
  tight: "border-warning bg-warning-soft text-warning",
  start_date_at_risk: "border-danger bg-danger-soft text-danger",
  start_date_passed: "border-danger bg-danger-soft text-danger",
  visa_approved: "border-success bg-success-soft text-success",
  refused: "border-line bg-surface text-default",
};

const HEADING: Record<F1StartDateTimeline["status"], string> = {
  no_start_date: "Add your I-20 program start date",
  too_early: "Too early for a visa",
  on_track: "On track",
  tight: "Time is tight",
  start_date_at_risk: "Start date at risk",
  start_date_passed: "Program start date has passed",
  visa_approved: "Visa approved",
  refused: "Start date planning paused",
};

/** Main sentence for a computed timeline. Exported for tests. */
export function f1TimelineMessage(t: F1StartDateTimeline, interviewDate: string | null): string {
  const d = t.dates;
  if (!d) return "Enter the program start date shown on your I-20 to see by when you should book.";
  const start = fmt(d.programStartDate);
  switch (t.status) {
    case "too_early":
      return t.basis === "interview" && interviewDate
        ? `Your interview on ${fmt(interviewDate)} is before ${fmt(d.issuanceWindowOpens)}, the first day an F-1 visa can be issued for a ${start} start. Choose a later date.`
        : `An F-1 visa can be issued from ${fmt(d.issuanceWindowOpens)}, 365 days before your ${start} start. Choose an interview on or after that date.`;
    case "on_track":
      return t.basis === "interview" && interviewDate
        ? `Your interview on ${fmt(interviewDate)} leaves time for passport return, travel and possible further review before ${start}.`
        : `Book your interview by ${fmt(d.latestSafeBookingDate)} to leave room for passport return, travel and possible further review before ${start}.`;
    case "tight":
      if (t.basis === "administrative_processing")
        return `Your case is in further review, which has no fixed end date. To start on ${start}, your passport should be back by about ${fmt(d.latestInterviewDate)}. Keep your DSO informed.`;
      return t.basis === "interview" && interviewDate
        ? `Your interview on ${fmt(interviewDate)} leaves enough time only if there is no further review. Keep your DSO informed.`
        : `The safe booking date (${fmt(d.latestSafeBookingDate)}) has passed. Book by ${fmt(d.lastPossibleBookingDate)} at the latest. If your case goes into further review, you may miss your ${start} start.`;
    case "start_date_at_risk":
      if (t.basis === "administrative_processing")
        return `Your case is still in further review and there may not be enough time left for passport return and travel before ${start}. Talk to your DSO about a later start date.`;
      return t.basis === "interview" && interviewDate
        ? `Your interview on ${fmt(interviewDate)} is after ${fmt(d.latestInterviewDate)}, the last date that leaves time for passport return and travel before ${start}. Talk to your DSO about a later start date.`
        : `Even with no further review, an interview booked now may not leave enough time before ${start}. Talk to your DSO about a later start date.`;
    case "start_date_passed":
      return `Your program start date (${start}) has passed. Contact your DSO about a new start date and an updated I-20.`;
    case "visa_approved":
      return `You may enter the U.S. from ${fmt(d.earliestEntryDate)}, 30 days before your ${start} start. Entering earlier is not allowed on an F-1 visa.`;
    case "refused":
      return "Your visa was refused, so the start date plan no longer applies. Talk to your DSO about your I-20 and next steps.";
    default:
      return "";
  }
}

// ─── Presentational view (no fetching; tested with static render) ─────────────

export interface F1StartDateTimelineViewProps {
  loadState: LoadState;
  details: F1DetailsSnapshot | null;
  /** False when the journey has no saved row yet, so the date cannot be stored. */
  canSave: boolean;
  saving?: boolean;
  saveError?: string | null;
  onSave?: (programStartDate: string) => void;
  onRetry?: () => void;
  today?: Date;
}

export function F1StartDateTimelineView({
  loadState,
  details,
  canSave,
  saving = false,
  saveError = null,
  onSave,
  onRetry,
  today,
}: F1StartDateTimelineViewProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [localDate, setLocalDate] = useState<string | null>(null);

  if (loadState === "loading") {
    return (
      <div role="status" className="mb-4 rounded-xl border border-line bg-surface p-3 text-[12.5px] text-subtle">
        Loading your I-20 program start date...
      </div>
    );
  }

  if (loadState === "error") {
    return (
      <div role="status" className="mb-4 rounded-xl border border-warning bg-warning-soft p-3 text-[12.5px] leading-[1.6] text-warning">
        <strong className="font-semibold">Start date timeline.</strong> We could not load your I-20
        program start date.{" "}
        {onRetry && (
          <button type="button" onClick={onRetry} className="font-semibold underline">
            Try again
          </button>
        )}
      </div>
    );
  }

  // Unsaved journeys can still preview the plan with a date that is kept on this screen only.
  const programStartDate = details?.programStartDate ?? localDate;
  const timeline = f1StartDateTimeline({
    programStartDate,
    interviewDate: details?.interviewDate ?? null,
    visaOutcome: details?.visaOutcome ?? null,
    today,
  });
  const showForm = timeline.status === "no_start_date" || editing;
  const draftValid = utcDay(draft) != null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftValid) return;
    if (canSave && onSave) onSave(draft);
    else setLocalDate(draft);
    setEditing(false);
  };

  const d = timeline.dates;
  const showBookingDates =
    d && timeline.basis === "booking" && ["on_track", "tight", "too_early"].includes(timeline.status);

  return (
    <section
      role="status"
      aria-label="F-1 start date timeline"
      className={`mb-4 rounded-xl border p-3 text-[12.5px] leading-[1.6] ${TONE[timeline.status]}`}
    >
      <p>
        <strong className="font-semibold">{HEADING[timeline.status]}.</strong>{" "}
        {f1TimelineMessage(timeline, details?.interviewDate ?? null)}
      </p>

      {d && (
        <dl className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1 text-default sm:grid-cols-2">
          <div>
            <dt className="inline text-subtle">Program start (I-20): </dt>
            <dd className="inline font-semibold">{fmt(d.programStartDate)}</dd>
          </div>
          <div>
            <dt className="inline text-subtle">Earliest U.S. entry: </dt>
            <dd className="inline font-semibold">{fmt(d.earliestEntryDate)}</dd>
          </div>
          {showBookingDates && (
            <>
              <div>
                <dt className="inline text-subtle">Safe booking date: </dt>
                <dd className="inline font-semibold">{fmt(d.latestSafeBookingDate)}</dd>
              </div>
              <div>
                <dt className="inline text-subtle">Last possible booking date: </dt>
                <dd className="inline font-semibold">{fmt(d.lastPossibleBookingDate)}</dd>
              </div>
            </>
          )}
        </dl>
      )}

      {showForm ? (
        <form onSubmit={submit} className="mt-3 flex flex-wrap items-end gap-2 text-default">
          <label className="flex flex-col gap-1">
            <span className="text-[12px] font-semibold">Program start date on your I-20</span>
            <input
              type="date"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="rounded-lg border border-line bg-surface-raised px-2 py-1.5 text-[13px] text-strong"
              required
            />
          </label>
          <button
            type="submit"
            disabled={!draftValid || saving}
            className="rounded-lg bg-primary px-3 py-1.5 text-[12.5px] font-semibold text-primary-foreground disabled:opacity-50"
          >
            {saving ? "Saving..." : canSave ? "Save date" : "Show my timeline"}
          </button>
          {editing && (
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-2 py-1.5 text-[12.5px] font-semibold underline"
            >
              Cancel
            </button>
          )}
          {!canSave && (
            <p className="w-full text-[11.5px] text-subtle">
              This date is used on this screen only and is not saved yet.
            </p>
          )}
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            setDraft(programStartDate ?? "");
            setEditing(true);
          }}
          className="mt-2 text-[12px] font-semibold underline"
        >
          Change start date
        </button>
      )}

      {saveError && <p className="mt-2 text-[12px] font-semibold text-danger">{saveError}</p>}

      {d && (
        <p className="mt-2 text-[11.5px] text-subtle">
          Based on an estimated {timeline.appointmentWaitDays}-day appointment wait (check the
          current wait on travel.state.gov), {F1_TIMELINE_DEFAULTS.passportReturnDays} days for
          passport return and {F1_TIMELINE_DEFAULTS.travelPrepDays} days to prepare for travel. The
          safe date also keeps {F1_TIMELINE_DEFAULTS.adminProcessingRiskBufferDays} days in case of
          further review (221(g)). That is a safety margin, not a processing time.
        </p>
      )}
    </section>
  );
}

// ─── Container (fetch + save) ─────────────────────────────────────────────────

function toSnapshot(raw: unknown): F1DetailsSnapshot {
  const row = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" && v ? v : null);
  return {
    programStartDate: str(row.program_start_date),
    interviewDate: str(row.interview_date),
    visaOutcome: str(row.visa_outcome) as F1VisaOutcome | null,
  };
}

export function F1StartDateTimelineNotice({ journeyId }: { journeyId?: string | null }) {
  const { journeyDataKey } = useJourneyEnvironment();
  const isF1 = journeyDataKey === F1_DATA_KEY;

  const [loadState, setLoadState] = useState<LoadState>(journeyId ? "loading" : "ready");
  const [details, setDetails] = useState<F1DetailsSnapshot | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!journeyId) {
      setLoadState("ready");
      return;
    }
    setLoadState("loading");
    try {
      const res = await fetch(`/api/journeys/${journeyId}/f1-details`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const body = await res.json();
      setDetails(toSnapshot(body?.data));
      setLoadState("ready");
    } catch {
      setLoadState("error");
    }
  }, [journeyId]);

  useEffect(() => {
    if (isF1) void load();
  }, [isF1, load]);

  const save = useCallback(
    async (programStartDate: string) => {
      if (!journeyId) return;
      setSaving(true);
      setSaveError(null);
      try {
        const res = await fetch(`/api/journeys/${journeyId}/f1-details`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ program_start_date: programStartDate }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          setSaveError(
            res.status === 400 && typeof body?.error === "string" && body.error.includes("program_end_date")
              ? "This start date is after the program end date saved for your I-20. Check both dates."
              : "Could not save the date. Please try again."
          );
          return;
        }
        setDetails((prev) => ({
          interviewDate: prev?.interviewDate ?? null,
          visaOutcome: prev?.visaOutcome ?? null,
          programStartDate,
        }));
      } catch {
        setSaveError("Could not save the date. Please try again.");
      } finally {
        setSaving(false);
      }
    },
    [journeyId]
  );

  if (!isF1) return null;

  return (
    <F1StartDateTimelineView
      loadState={loadState}
      details={details}
      canSave={Boolean(journeyId)}
      saving={saving}
      saveError={saveError}
      onSave={save}
      onRetry={load}
    />
  );
}
