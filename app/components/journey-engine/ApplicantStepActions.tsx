"use client";

import React, { useState } from "react";
import { ArrowRight, CheckCircle2, Clock, RotateCcw } from "lucide-react";
import { useLanguage } from "@/app/context/LanguageContext";
import type { ApplicantStepState, JourneyApplicant } from "@/types/applicant";
import {
  getApplicantStepState,
  getNextTodoApplicantForStep,
  getStepApplicantProgress,
} from "@/lib/journey/applicantHelpers";
import type { RoadmapStepV3 } from "./types";

interface ApplicantStepActionsProps {
  step: RoadmapStepV3;
  /** The person shown in the step right now. */
  applicant: JourneyApplicant;
  /** Full active roster (principal + derivatives). */
  applicants: JourneyApplicant[];
  /** This step's per-person progress map. */
  progress: Record<string, ApplicantStepState> | undefined;
  onSelectApplicant?: (applicantId: string) => void;
  /** Marks this person done (a tool saves its own data first). Resolves true on success. */
  onMarkDone: () => Promise<boolean>;
  /** Sets this person back to "to do". Resolves true on success. */
  onReopen: () => Promise<boolean>;
  /** Optional label for the main button. Default: "Mark {name} done". */
  markLabel?: string;
  /** Extra line under the button while the person is still to do. */
  hint?: React.ReactNode;
  className?: string;
}

/**
 * The one control that finishes a person on a per-person (F-4) step.
 *
 * - To do: "Mark {name} done", then it moves on to the next person still to do.
 * - Done: "Go to {next}" while someone is left, else "All N done", plus Undo.
 * - Joining later (set in Family Members): a note, no buttons. A person who was set as
 *   joining later on this step only (older data) gets a "coming now" button to undo it.
 */
export function ApplicantStepActions({
  step,
  applicant,
  applicants,
  progress,
  onSelectApplicant,
  onMarkDone,
  onReopen,
  markLabel,
  hint,
  className = "",
}: ApplicantStepActionsProps) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);

  const name = applicant.fullName || t(`journeyApplicants.relation.${applicant.relation}`);
  const state = getApplicantStepState(progress, applicant.id);
  const rosterLater = applicant.status === "joining_later";
  const stepLater = !rosterLater && state.status === "joining_later";
  const isDone = !rosterLater && !stepLater && state.status === "done";
  const summary = getStepApplicantProgress(step, { applicants: progress }, applicants);

  const nextAfter = (map: Record<string, ApplicantStepState> | undefined) =>
    getNextTodoApplicantForStep(step, { applicants: map }, applicants, applicant.id);
  const nameOf = (p: JourneyApplicant) =>
    p.fullName || t(`journeyApplicants.relation.${p.relation}`);

  const run = async (fn: () => Promise<boolean>, after?: () => void) => {
    if (busy) return;
    setBusy(true);
    try {
      const ok = await fn();
      if (ok) after?.();
    } finally {
      setBusy(false);
    }
  };

  const shell = `mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 ${className}`;

  if (rosterLater) {
    return (
      <div className={shell}>
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12.5px] leading-snug text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/30 dark:text-amber-200">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <span>
            <strong>{t("journeyApplicants.joiningLaterTitle", { name })}</strong>{" "}
            {t("journeyApplicants.joiningLaterBody")}
          </span>
        </div>
      </div>
    );
  }

  if (stepLater) {
    return (
      <div className={shell}>
        <p className="text-[12.5px] text-amber-900 dark:text-amber-200">
          {t("journeyApplicants.stepJoiningLater", { name })}
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={() => run(onReopen)}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 text-[12.5px] font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-200 dark:hover:bg-amber-950/60"
        >
          {t("journeyApplicants.resumeApplicant", { name })}
        </button>
      </div>
    );
  }

  if (!isDone) {
    return (
      <div className={shell}>
        <div className="min-w-0">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(onMarkDone, () => {
                const next = nextAfter({
                  ...(progress || {}),
                  [applicant.id]: { status: "done", completedAt: new Date().toISOString() },
                });
                if (next) onSelectApplicant?.(next.id);
              })
            }
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[var(--rv-ch2)] dark:bg-purple-800 px-4 text-[13px] font-semibold text-white transition-colors hover:opacity-90 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {markLabel || t("journeyApplicants.markDone", { name })}
          </button>
          {hint && <div className="mt-1.5 text-[11.5px] text-muted-foreground">{hint}</div>}
        </div>
      </div>
    );
  }

  const next = nextAfter(progress);
  return (
    <div className={shell}>
      <div className="flex flex-wrap items-center gap-2">
        {next && onSelectApplicant ? (
          <button
            type="button"
            onClick={() => onSelectApplicant(next.id)}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[var(--rv-ch2)] dark:bg-purple-800 px-4 text-[13px] font-semibold text-white transition-colors hover:opacity-90"
          >
            {t("journeyApplicants.goToPerson", { name: nameOf(next) })}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <span className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-4 text-[13px] font-semibold text-emerald-700 dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {summary.isComplete
              ? t("journeyApplicants.allDone", { count: String(summary.counted) })
              : t("journeyApplicants.personDone", { name })}
          </span>
        )}
        <span className="text-[12px] font-medium text-emerald-700 dark:text-emerald-400">
          {next ? t("journeyApplicants.personDone", { name }) : ""}
        </span>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() => run(onReopen)}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-[12px] font-semibold text-muted-foreground underline-offset-2 hover:underline disabled:opacity-50"
        title={t("journeyApplicants.markTodoFor", { name })}
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        {t("journeyApplicants.undo")}
      </button>
    </div>
  );
}
