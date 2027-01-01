"use client";

/**
 * F-1 start date timeline notice for the booking step (`step_3_f1_booking`, JSON block
 * `guide_data.f1_start_date_timeline`).
 *
 * Reads the I-20 program start date from the EXISTING `f1_journey_details.program_start_date`
 * column through `/api/journeys/[id]/f1-details` (no second date field anywhere), and lets the
 * student enter it there when it is missing. The math lives in
 * `lib/journey/f1/startDateTimeline.ts`, loading / saving in `lib/journey/f1/useF1StartDate.ts`.
 * The dashboard only displays the date (Case tracking box, `buildF1Tracking`).
 *
 * Shown only on an F-1 journey: the container returns null unless the journey environment's data
 * key is "f-1" (the API route also refuses non-F-1 journeys).
 */

import React, { useState } from "react";
import { useJourneyEnvironment } from "@/app/context/JourneyEnvironmentContext";
import {
  F1_TIMELINE_DEFAULTS,
  f1StartDateTimeline,
  type F1StartDateTimeline,
} from "@/lib/journey/f1/startDateTimeline";
import {
  F1_ESTIMATE_NOTE,
  F1_TIMELINE_HEADING,
  f1TimelineMessage,
  formatF1Date,
} from "@/lib/journey/f1/startDateTimelineCopy";
import type { F1JourneyFacts } from "@/lib/journey/f1/dashboardTimeline";
import {
  useF1StartDate,
  type F1DetailsSnapshot,
  type F1LoadState as LoadState,
} from "@/lib/journey/f1/useF1StartDate";
import { utcDay } from "@/lib/journey/f1/dateOnly";

const F1_DATA_KEY = "f-1";

const TONE: Record<F1StartDateTimeline["status"], string> = {
  no_start_date: "text-strong",
  too_early: "text-info",
  interview_booked: "text-info",
  on_track: "text-success",
  tight: "text-warning",
  start_date_at_risk: "text-danger",
  start_date_passed: "text-danger",
  visa_approved: "text-success",
  refused: "text-strong",
};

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

  const programStartDate = details?.programStartDate ?? null;
  const timeline = f1StartDateTimeline({
    programStartDate,
    interviewDate: details?.interviewDate ?? null,
    visaOutcome: details?.visaOutcome ?? null,
    interviewBooked: details?.interviewBooked,
    today,
  });
  const showForm = timeline.status === "no_start_date" || editing;
  const draftValid = utcDay(draft) != null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftValid) return;
    onSave?.(draft);
    setEditing(false);
  };

  const d = timeline.dates;
  const showBookingDates = d && timeline.basis === "booking";

  return (
    <section
      role="status"
      aria-label="Program start date"
      className="mb-6 rounded-2xl border border-line bg-surface-raised p-5 text-[13.5px] leading-[1.6] text-default"
    >
      <h2 className={`text-[15px] font-bold ${TONE[timeline.status]}`}>
        {F1_TIMELINE_HEADING[timeline.status]}
      </h2>
      <p className="mt-1">{f1TimelineMessage(timeline, details?.interviewDate ?? null)}</p>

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
          className="mt-2 text-[12.5px] font-semibold text-brand-text underline"
        >
          Change program start date
        </button>
      )}

      {saveError && <p className="mt-2 text-[12px] font-semibold text-danger">{saveError}</p>}

      {d && !showForm && (
        <details className="mt-3 text-[12.5px] text-subtle">
          <summary className="cursor-pointer font-semibold">All dates and how we worked them out</summary>
          <dl className="mt-2 space-y-1">
            {(
              [
                ["Program start", d.programStartDate],
                ...(showBookingDates
                  ? [
                      ["Recommended to book by", d.latestSafeBookingDate],
                      ["Latest estimated booking date", d.lastPossibleBookingDate],
                    ]
                  : []),
                ["Earliest U.S. entry", d.earliestEntryDate],
              ] as [string, string][]
            ).map(([label, date]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt>{label}</dt>
                <dd className="font-semibold text-default">{formatF1Date(date)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2">
            {showBookingDates && `${F1_ESTIMATE_NOTE} `}
            Based on an estimated {timeline.appointmentWaitDays}-day appointment wait (check the
            current wait on travel.state.gov), {F1_TIMELINE_DEFAULTS.passportReturnDays} days for
            passport return and {F1_TIMELINE_DEFAULTS.travelPrepDays} days to prepare for travel. The
            recommended date also keeps {F1_TIMELINE_DEFAULTS.adminProcessingRiskBufferDays} days in case of
            further review (221(g)). That is a safety margin, not a processing time.
          </p>
        </details>
      )}
    </section>
  );
}

// ─── Container ────────────────────────────────────────────────────────────────

export function F1StartDateTimelineNotice({
  journeyId,
  facts,
}: {
  journeyId?: string | null;
  facts?: F1JourneyFacts;
}) {
  const { journeyDataKey } = useJourneyEnvironment();
  const isF1 = journeyDataKey === F1_DATA_KEY;
  const { loadState, details, canSave, saving, saveError, save, reload } = useF1StartDate(
    journeyId,
    isF1,
    facts
  );

  if (!isF1) return null;

  return (
    <F1StartDateTimelineView
      loadState={loadState}
      details={details}
      canSave={canSave}
      saving={saving}
      saveError={saveError}
      onSave={save}
      onRetry={reload}
    />
  );
}
