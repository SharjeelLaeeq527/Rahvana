"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { F1JourneyFacts } from "./dashboardTimeline";
import type { F1VisaOutcome } from "./startDateTimeline";

export interface F1DetailsSnapshot {
  programStartDate: string | null;
  interviewDate: string | null;
  visaOutcome: F1VisaOutcome | null;
  interviewBooked?: boolean;
}

export type F1LoadState = "loading" | "ready" | "error";

const EMPTY: F1DetailsSnapshot = { programStartDate: null, interviewDate: null, visaOutcome: null };

function toSnapshot(raw: unknown): F1DetailsSnapshot {
  const row = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" && v ? v : null);
  return {
    programStartDate: str(row.program_start_date),
    interviewDate: str(row.interview_date),
    visaOutcome: str(row.visa_outcome) as F1VisaOutcome | null,
  };
}

/** Reads the saved F-1 details row. Throws when it cannot be loaded. */
export async function fetchF1Details(journeyId: string): Promise<F1DetailsSnapshot> {
  const res = await fetch(`/api/journeys/${journeyId}/f1-details`, { cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  const body = await res.json();
  return toSnapshot(body?.data);
}

/**
 * Loads and saves the I-20 program start date (`f1_journey_details` through
 * `/api/journeys/[id]/f1-details`). What the student recorded in the journey (`facts`) wins over
 * the row, because the journey tools do not write the outcome there. Without a saved journey the
 * date is kept in memory only (`canSave` is false).
 */
export function useF1StartDate(journeyId: string | null | undefined, enabled: boolean, facts?: F1JourneyFacts) {
  const [loadState, setLoadState] = useState<F1LoadState>(journeyId ? "loading" : "ready");
  const [row, setRow] = useState<F1DetailsSnapshot | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    if (!journeyId) {
      setLoadState("ready");
      return;
    }
    let cancelled = false;
    setLoadState("loading");
    fetchF1Details(journeyId)
      .then((snapshot) => {
        if (cancelled) return;
        setRow(snapshot);
        setLoadState("ready");
      })
      .catch(() => {
        if (!cancelled) setLoadState("error");
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, journeyId, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  const save = useCallback(
    async (programStartDate: string) => {
      if (!journeyId) {
        setRow((prev) => ({ ...(prev ?? EMPTY), programStartDate }));
        return;
      }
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
        setRow((prev) => ({ ...(prev ?? EMPTY), programStartDate }));
      } catch {
        setSaveError("Could not save the date. Please try again.");
      } finally {
        setSaving(false);
      }
    },
    [journeyId]
  );

  const { visaOutcome, interviewDate, interviewBooked } = facts ?? {};
  const details = useMemo<F1DetailsSnapshot>(() => {
    const base = row ?? EMPTY;
    return {
      programStartDate: base.programStartDate,
      interviewDate: interviewDate ?? base.interviewDate,
      visaOutcome: visaOutcome ?? base.visaOutcome,
      interviewBooked: Boolean(interviewBooked),
    };
  }, [row, visaOutcome, interviewDate, interviewBooked]);

  return { loadState, details, canSave: Boolean(journeyId), saving, saveError, save, reload };
}
