"use client";

/**
 * AlertCenter — Slim left sidebar showing ONLY critical and warning issues.
 *
 * Removes informational, resolved, evidence categories, and scores from
 * the old sidebar. Shows a clean, scannable list of actionable items.
 *
 * Displays:
 * - Count summary: Critical (N) · Warnings (N)
 * - Expandable issue rows with "Go to step" CTA
 * - "All clear" state when no critical/warning issues
 */

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CircleAlert,
  AlertTriangle,
  ShieldCheck,
  ChevronRight,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { AggregatedIssue } from "@/lib/case-strength/aggregate-issues";

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface AlertCenterProps {
  /** All issues (will be filtered to critical + warning only) */
  issues: AggregatedIssue[];
  onOpenStep?: (chapterIdx: number, stepIdx: number) => void;
  /** Opens the Case Strength score breakdown — used by `score-drop` alerts (§6C). */
  onViewScore?: () => void;
  /** Before the user has started, show a neutral cue instead of "All clear". */
  notStarted?: boolean;
}

// ─── Severity styles ─────────────────────────────────────────────────────────────

const SEV = {
  critical: {
    rowClass:
      "border-destructive/50 bg-destructive/5 dark:bg-destructive/10 shadow-[0_1px_3px_rgba(220,38,38,0.06)]",
    expandedRowClass:
      "border-destructive/60 bg-destructive/10 dark:bg-destructive/15 shadow-[0_4px_12px_rgba(220,38,38,0.12)]",
    iconBoxClass: "bg-destructive/10 text-destructive",
    titleClass: "text-destructive",
    chipClass: "border border-destructive/30 bg-destructive/10 text-destructive",
    icon: CircleAlert,
  },
  warning: {
    rowClass:
      "border-amber-500/50 bg-amber-500/5 dark:bg-amber-500/10 shadow-[0_1px_3px_rgba(217,119,6,0.06)]",
    expandedRowClass:
      "border-amber-500/60 bg-amber-500/10 dark:bg-amber-500/15 shadow-[0_4px_12px_rgba(217,119,6,0.12)]",
    iconBoxClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    titleClass: "text-amber-800 dark:text-amber-300",
    chipClass:
      "border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    icon: AlertTriangle,
  },
};

// ─── Issue Row ────────────────────────────────────────────────────────────────────

function AlertRow({
  issue,
  expanded,
  onToggle,
  onOpenStep,
  onViewScore,
}: {
  issue: AggregatedIssue;
  expanded: boolean;
  onToggle: () => void;
  onOpenStep?: () => void;
  onViewScore?: () => void;
}) {
  const isScoreDrop = issue.kind === "score-drop";
  const s = SEV[issue.level as "critical" | "warning"];
  const Icon = s.icon;
  const stepLabel = issue.stepName
    ? issue.stepName.replace(/^(Chapter\s*\d+[:\s-]*|Step\s*\d+[:\s-]*)/i, "").trim() ||
      issue.stepName
    : `Step ${issue.stepNumber}`;

  return (
    <div
      className={`overflow-hidden rounded-xl border transition-all ${
        expanded ? s.expandedRowClass : s.rowClass
      }`}
    >
      <button
        onClick={onToggle}
        className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors"
      >
        <div
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${s.iconBoxClass} ${
            issue.level === "critical" ? "border-destructive/40" : "border-amber-500/40"
          }`}
        >
          <Icon size={13} strokeWidth={2.5} />
        </div>
        <div className="min-w-0 flex-1">
          <p className={`text-[11px] leading-snug font-bold ${s.titleClass}`}>
            {issue.title}
          </p>
          <span
            className={`mt-1.5 inline-block rounded-md px-2 py-0.5 text-[8.5px] font-bold ${s.chipClass}`}
          >
            {stepLabel}
          </span>
        </div>
        <ChevronDown
          size={12}
          className="mt-1 shrink-0 text-muted-foreground transition-transform duration-200"
          style={{ transform: expanded ? "rotate(180deg)" : "rotate(0)" }}
        />
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="overflow-hidden"
          >
            <div
              className={`space-y-2 border-t px-3 pt-0.5 pb-3 ${
                issue.level === "critical" ? "border-destructive/25" : "border-amber-500/25"
              }`}
            >
              {issue.hint && (
                <p className="pt-2 text-[10.5px] leading-relaxed text-muted-foreground">{issue.hint}</p>
              )}
              {isScoreDrop
                ? onViewScore && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewScore();
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition-all hover:brightness-95 ${s.chipClass}`}
                    >
                      View breakdown <ChevronRight size={10} />
                    </button>
                  )
                : onOpenStep && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenStep();
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition-all hover:brightness-95 ${s.chipClass}`}
                    >
                      Go to step <ChevronRight size={10} />
                    </button>
                  )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────────

export function AlertCenter({ issues, onOpenStep, onViewScore, notStarted }: AlertCenterProps) {
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);

  // Main Alert Center card is open by default.
  const [isCollapsed, setIsCollapsed] = useState(true);

  // Filter to critical + warning only, exclude resolved
  const activeIssues = issues.filter(
    (i) => (i.level === "critical" || i.level === "warning") && !i.resolved
  );

  const critCount = activeIssues.filter((i) => i.level === "critical").length;
  const warnCount = activeIssues.filter((i) => i.level === "warning").length;

  // Empty state
  if (activeIssues.length === 0) {
    if (notStarted) {
      return (
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-muted/50 px-4 py-4">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-border bg-muted">
            <ShieldCheck size={15} className="text-muted-foreground" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-extrabold text-foreground/70">No alerts yet</div>
            <div className="mt-0.5 text-[9.5px] text-muted-foreground">
              Alerts will appear here as you work through your steps.
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="flex items-center gap-3 rounded-2xl border border-teal-500/30 bg-teal-500/10 px-4 py-4 shadow-sm">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-teal-500/30 bg-teal-500/15">
          <ShieldCheck size={15} className="text-teal-700 dark:text-teal-300" />
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-extrabold text-teal-700 dark:text-teal-300">All clear</div>
          <div className="mt-0.5 text-[9.5px] text-teal-700/70 dark:text-teal-300/70">
            No critical or warning issues
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-muted/40 shadow-md">
      {/* Header */}
      <div
        className={`border-b border-border/60 px-4 py-3.5 ${
          critCount > 0
            ? "bg-gradient-to-br from-destructive/10 to-amber-500/10"
            : "bg-gradient-to-br from-amber-500/10 to-amber-500/5"
        }`}
      >
        {/* Header title + collapse/expand button */}
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div
              className={`flex h-6 w-6 items-center justify-center rounded-lg border ${
                critCount > 0
                  ? "border-destructive/50 bg-destructive/10 text-destructive"
                  : "border-amber-500/50 bg-amber-500/10 text-amber-600 dark:text-amber-400"
              }`}
            >
              {critCount > 0 ? (
                <CircleAlert size={12} strokeWidth={2.5} />
              ) : (
                <AlertTriangle size={12} strokeWidth={2.5} />
              )}
            </div>

            <h3 className="text-[10px] font-bold tracking-[0.14em] text-muted-foreground uppercase">
              Alert Center
            </h3>
          </div>

          {/* Main card collapse/expand button */}
          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            aria-label={isCollapsed ? "Expand Alert Center" : "Collapse Alert Center"}
            aria-expanded={!isCollapsed}
            className="flex h-7 w-7 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
          >
            {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
        </div>

        {/* Severity count badges */}
        <div className="flex flex-wrap items-center gap-2">
          {critCount > 0 && (
            <span className="rounded-full border border-destructive/40 bg-destructive/10 px-2.5 py-1 text-[9px] font-bold text-destructive">
              {critCount} Critical Issue{critCount !== 1 ? "s" : ""}
            </span>
          )}

          {warnCount > 0 && (
            <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[9px] font-bold text-amber-700 dark:text-amber-300">
              {warnCount} Warning{warnCount !== 1 ? "s" : ""}
            </span>
          )}
        </div>
      </div>

      {/* Collapsible issue list */}
      {!isCollapsed && (
        <div className="max-h-[600px] space-y-2 overflow-y-auto p-2.5 custom-scrollbar">
          {activeIssues.map((issue, i) => (
            <AlertRow
              key={`${issue.stepKey}-${i}`}
              issue={issue}
              expanded={expandedIdx === i}
              onToggle={() => setExpandedIdx((cur) => (cur === i ? null : i))}
              onOpenStep={
                onOpenStep ? () => onOpenStep(issue.chapterIdx, issue.stepIdx) : undefined
              }
              onViewScore={onViewScore}
            />
          ))}
        </div>
      )}
    </div>
  );
}
