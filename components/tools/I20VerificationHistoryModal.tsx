"use client";

import React from "react";
import {
  CheckCircle2,
  ChevronRight,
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

function formatHistoryDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Updated recently";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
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
      <DialogContent className="max-h-[82vh] w-[94%] max-w-xl overflow-hidden rounded-2xl border border-tool-line bg-tool-card p-0 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-tool-line px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--tool-accent-tint)] text-[var(--tool-accent-ink)]">
              <History className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <DialogTitle className="font-serif text-base font-semibold leading-none text-tool-ink">
                  Verification history
                </DialogTitle>
                <span className="rounded-full bg-tool-card-sunken px-2 py-0.5 text-[10px] font-semibold tabular-nums text-tool-muted">
                  {history.length}
                </span>
              </div>
              <DialogDescription className="mt-1 truncate text-[11px] text-tool-muted">
                {isJourney
                  ? "Reviews linked to this journey."
                  : "Reopen a saved report or continue an in-progress review."}
              </DialogDescription>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-tool-muted transition-colors hover:bg-tool-card-sunken hover:text-tool-ink"
            aria-label="Close verification history"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[58vh] overflow-y-auto">
          {history.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-tool-line bg-tool-card-sunken text-tool-muted">
                <Clock3 className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-3 text-sm font-semibold text-tool-ink">
                No reviews yet
              </h3>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-tool-muted">
                Your saved progress and generated consistency reports will appear here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-tool-line" role="list">
              {history.map((item) => {
                const completed = item.status === "completed";

                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onOpenSession(item.id)}
                      className="group flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-tool-card-sunken/70 focus:bg-tool-card-sunken/70 focus:outline-none"
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          completed
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                            : "bg-[var(--tool-accent-tint)] text-[var(--tool-accent-ink)]"
                        }`}
                      >
                        {completed ? (
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-tool-ink">
                          I-20 review
                        </span>
                        <p className="mt-0.5 text-[11px] text-tool-muted">
                          {formatHistoryDate(item.updated_at)}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          completed
                            ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                            : "border-tool-line bg-tool-card-sunken text-tool-muted"
                        }`}
                      >
                        {completed ? "Completed" : "In progress"}
                      </span>

                      <span className="hidden shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[var(--tool-accent-ink)] sm:inline-flex">
                        {completed ? "View" : "Resume"}
                        <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-tool-muted transition-transform group-hover:translate-x-0.5 sm:hidden"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-tool-line bg-tool-card-sunken/30 px-5 py-2.5">
          <span className="text-[11px] text-tool-muted">
            {history.length === 1
              ? "1 saved session"
              : `${history.length} saved sessions`}
          </span>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="min-h-8 rounded-lg border border-tool-line bg-tool-card px-3 text-xs font-semibold text-tool-ink transition-colors hover:bg-tool-card-sunken"
          >
            Close
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
