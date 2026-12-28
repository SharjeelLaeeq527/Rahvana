"use client";

import React from "react";
import {
  CheckCircle2,
  Clock3,
  FileCheck2,
  History,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

interface HistoryItem {
  id: string;
  status: string;
  updated_at: string;
}

interface I20VerificationHistoryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  history: HistoryItem[];
  onOpenSession: (id: string) => void;
  isJourney?: boolean;
}

export function I20VerificationHistoryModal({
  open,
  onOpenChange,
  history,
  onOpenSession,
  isJourney = false,
}: I20VerificationHistoryModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] w-[95%] max-w-3xl overflow-hidden rounded-3xl border border-tool-line bg-tool-card p-0 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-tool-line px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--tool-accent-tint)] text-[var(--tool-accent-ink)]">
              <History className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="font-serif text-lg font-semibold text-tool-ink sm:text-xl">
                  Verification history
                </DialogTitle>
                <span className="rounded-full border border-tool-line bg-tool-card-sunken px-2.5 py-1 text-[10px] font-bold text-tool-muted">
                  {history.length} {history.length === 1 ? "review" : "reviews"}
                </span>
              </div>
              <DialogDescription className="mt-1 text-xs leading-relaxed text-tool-muted">
                {isJourney
                  ? "Verification reviews associated with this journey."
                  : "Resume an in-progress review or reopen a generated report."}
              </DialogDescription>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-tool-muted transition hover:bg-tool-card-sunken hover:text-tool-ink"
            aria-label="Close verification history"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[62vh] overflow-y-auto p-5 sm:p-6">
          {history.length === 0 ? (
            <div className="flex min-h-72 flex-col items-center justify-center px-4 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-tool-line bg-tool-card-sunken text-tool-muted">
                <Clock3 className="h-8 w-8 stroke-[1.5]" />
              </span>
              <h3 className="mt-4 text-base font-bold text-tool-ink">
                No verification reviews yet
              </h3>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-tool-muted">
                Saved progress and generated reports will appear here when you start a review.
              </p>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="mt-5 min-h-10 rounded-xl border border-tool-line px-4 text-sm font-semibold text-tool-ink transition hover:bg-tool-card-sunken"
              >
                Start reviewing
              </button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {history.map((item) => {
                const completed = item.status === "completed";
                const date = new Date(item.updated_at);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenSession(item.id)}
                    className="group rounded-2xl border border-tool-line bg-tool-card-sunken p-4 text-left transition hover:border-[var(--tool-accent)]/50 hover:bg-tool-card hover:shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          completed
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                            : "bg-[var(--tool-accent-tint)] text-[var(--tool-accent-ink)]"
                        }`}
                      >
                        {completed ? (
                          <CheckCircle2 className="h-5 w-5" />
                        ) : (
                          <FileCheck2 className="h-5 w-5" />
                        )}
                      </span>
                      <span className="rounded-full border border-tool-line bg-tool-card px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-tool-muted">
                        {completed ? "Completed" : "In progress"}
                      </span>
                    </div>
                    <h3 className="mt-3 text-sm font-bold text-tool-ink">
                      I-20 document review
                    </h3>
                    <p className="mt-1 text-xs text-tool-muted">
                      Updated{" "}
                      {Number.isNaN(date.getTime())
                        ? "recently"
                        : date.toLocaleString(undefined, {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                    </p>
                    <span className="mt-4 inline-flex text-xs font-bold text-[var(--tool-accent-ink)]">
                      {completed ? "View report" : "Continue review"} →
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-tool-line px-5 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="min-h-10 rounded-xl border border-tool-line px-4 text-sm font-semibold text-tool-ink transition hover:bg-tool-card-sunken"
          >
            Close
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
