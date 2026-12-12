"use client";

/**
 * JourneyRiskCard — Case Strength side-panel card showing INA-level risks.
 * Matches DocCaseStrengthMeter design system for visual consistency.
 *
 * Driven entirely by eligibility quest answers + consistency baseline.
 * Same collapsible header pattern, same typography, same color language.
 */

import React, { useMemo, useState } from "react";
import {
  ShieldAlert,
  AlertTriangle,
  Info,
  ChevronDown,
  ArrowRight,
  ShieldCheck,
  ClipboardList,
} from "lucide-react";
import {
  detectRiskFlags,
  detectRiskFlagsFromEligibilityQuest,
  type RiskFlag,
} from "@/lib/case-strength";

interface JourneyRiskCardProps {
  metadata: Record<string, any> | null | undefined;
  onOpenEligibility?: () => void;
  defaultCollapsed?: boolean;
  contextLabel?: string;
}

// ─── Shared severity styling (matches DocCaseStrengthMeter palette) ──────────

const SEV: Record<
  RiskFlag["severity"],
  {
    rowClass: string;
    borderClass: string;
    titleClass: string;
    fgClass: string;
    chipClass: string;
    label: string;
    iconClass: string;
    Icon: React.ComponentType<{ size?: number; color?: string; className?: string }>;
  }
> = {
  critical: {
    rowClass: "border-destructive/30 bg-destructive/5 dark:bg-destructive/10",
    borderClass: "border-destructive/20",
    titleClass: "text-destructive",
    fgClass: "text-destructive/90",
    chipClass: "bg-destructive/15 text-destructive",
    label: "Critical",
    iconClass: "text-destructive",
    Icon: ShieldAlert,
  },
  warning: {
    rowClass: "border-amber-500/30 bg-amber-500/5 dark:bg-amber-500/10",
    borderClass: "border-amber-500/20",
    titleClass: "text-amber-800 dark:text-amber-300",
    fgClass: "text-amber-900 dark:text-amber-200",
    chipClass: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
    label: "Warning",
    iconClass: "text-amber-600 dark:text-amber-400",
    Icon: AlertTriangle,
  },
  advisory: {
    rowClass: "border-primary/30 bg-primary/5 dark:bg-primary/10",
    borderClass: "border-primary/20",
    titleClass: "text-primary",
    fgClass: "text-primary/90",
    chipClass: "bg-primary/15 text-primary",
    label: "Note",
    iconClass: "text-primary",
    Icon: Info,
  },
};

// ─── Risk indicator (mirrors DocCaseStrengthMeter's ScoreRing visual weight) ──

function RiskIndicator({
  count,
  ringClass,
  label,
}: {
  count: number;
  ringClass: string;
  label: string;
}) {
  return (
    <div
      className="relative shrink-0 flex flex-col items-center justify-center"
      style={{ width: 64, height: 64 }}
    >
      <div className={`w-12 h-12 rounded-full flex items-center justify-center border-2 ${ringClass}`}>
        <span className="text-[16px] font-black leading-none">{count}</span>
      </div>
      <span className="text-[7.5px] text-muted-foreground font-bold uppercase tracking-wider mt-0.5">
        {label}
      </span>
    </div>
  );
}

function FlagRow({ flag }: { flag: RiskFlag }) {
  const [open, setOpen] = useState(false);
  const s = SEV[flag.severity];
  const Icon = s.Icon;
  return (
    <div className={`rounded-[10px] border overflow-hidden ${s.rowClass}`}>
      <button
        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left hover:brightness-[0.98] transition-all"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <Icon size={13} className={s.iconClass} />
        <span className={`flex-1 text-[11.5px] font-semibold leading-snug ${s.titleClass}`}>
          {flag.title}
        </span>
        <ChevronDown
          size={12}
          className={`shrink-0 ${s.iconClass}`}
          style={{
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 0.2s",
          }}
        />
      </button>
      {open && (
        <div className={`px-3 pb-2.5 pt-0.5 border-t ${s.borderClass}`}>
          <p className={`text-[11px] leading-relaxed ${s.fgClass}`}>{flag.advisory}</p>
        </div>
      )}
    </div>
  );
}

// ─── Main component ─────────────────────────────────────────────────────────

export function JourneyRiskCard({
  metadata,
  onOpenEligibility,
  defaultCollapsed = false,
  contextLabel = "Case Strength",
}: JourneyRiskCardProps) {
  const [open, setOpen] = useState(!defaultCollapsed);

  const allFlags = useMemo<RiskFlag[]>(() => {
    if (!metadata) return [];
    const questAnswers = metadata["questAnswers_eligibility-suite"] as
      | Record<string, Record<string, string | string[]>>
      | undefined;
    const consistency = metadata.consistencyBaseline as
      | { marriageDate?: string; petitionerDateOfBirth?: string; beneficiaryDateOfBirth?: string }
      | undefined;
    const fromQuest = detectRiskFlagsFromEligibilityQuest(questAnswers);
    const fromDates = consistency?.marriageDate
      ? detectRiskFlags({
          marriage_date: consistency.marriageDate,
          petitioner_dob: consistency.petitionerDateOfBirth,
          beneficiary_dob: consistency.beneficiaryDateOfBirth,
        })
      : [];
    const seen = new Set<string>();
    const out: RiskFlag[] = [];
    for (const f of [...fromQuest, ...fromDates]) {
      if (!seen.has(f.id)) {
        seen.add(f.id);
        out.push(f);
      }
    }
    const order: Record<RiskFlag["severity"], number> = { critical: 0, warning: 1, advisory: 2 };
    return out.sort((a, b) => order[a.severity] - order[b.severity]);
  }, [metadata]);

  const hasAnsweredQuest = !!metadata?.["questAnswers_eligibility-suite"];

  const criticalCount = allFlags.filter((f) => f.severity === "critical").length;
  const warningCount = allFlags.filter((f) => f.severity === "warning").length;
  const advisoryCount = allFlags.filter((f) => f.severity === "advisory").length;

  // ── State derivation ─────────────────────────────────────────────────────
  let stateLabel: string;
  let stateRingClass: string;
  let stateBadgeClass: string;
  let stateText: string;
  let StateIcon: React.ComponentType<{ size?: number; color?: string; className?: string }>;

  if (!hasAnsweredQuest) {
    // On dashboard: hide when not started — no point showing empty panel
    if (defaultCollapsed) return null;
    stateLabel = "Take check";
    stateRingClass = "border-muted-foreground/50 bg-muted/40 text-muted-foreground";
    stateBadgeClass = "border border-border bg-muted text-muted-foreground";
    stateText = "Answer a few questions to find any case risks";
    StateIcon = ClipboardList;
  } else if (allFlags.length === 0) {
    // Dashboard: hide when clean — no risks = no panel needed
    if (defaultCollapsed) return null;
    stateLabel = "All good";
    stateRingClass = "border-emerald-600/70 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400";
    stateBadgeClass = "border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
    stateText = "No issues found in your case";
    StateIcon = ShieldCheck;
  } else if (criticalCount > 0) {
    stateLabel = `${allFlags.length} to fix`;
    stateRingClass = "border-destructive bg-destructive/10 text-destructive";
    stateBadgeClass = "border border-destructive/30 bg-destructive/10 text-destructive";
    stateText = "Important issues found, please review";
    StateIcon = ShieldAlert;
  } else if (warningCount > 0) {
    stateLabel = `${allFlags.length} to review`;
    stateRingClass = "border-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-400";
    stateBadgeClass = "border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300";
    stateText = "Some things to be careful about";
    StateIcon = AlertTriangle;
  } else {
    stateLabel = "Notes";
    stateRingClass = "border-primary bg-primary/10 text-primary";
    stateBadgeClass = "border border-primary/30 bg-primary/10 text-primary";
    stateText = "A few things worth knowing";
    StateIcon = Info;
  }

  return (
    <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
      {/* ── Compact header (always visible) — matches DocCaseStrengthMeter ─── */}
      <button
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/50 transition-colors ${
          open ? "bg-card" : "bg-muted/30"
        }`}
        aria-expanded={open}
      >
        {/* Indicator — matches ScoreRing dimensions in DocCaseStrengthMeter */}
        {hasAnsweredQuest && allFlags.length > 0 ? (
          <RiskIndicator count={allFlags.length} ringClass={stateRingClass} label="risks" />
        ) : (
          <div
            className="relative shrink-0 flex items-center justify-center"
            style={{ width: 64, height: 64 }}
          >
            <div className={`w-12 h-12 rounded-full flex items-center justify-center border-2 ${stateRingClass}`}>
              <StateIcon size={20} />
            </div>
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground leading-tight">
            {contextLabel}
          </div>
          <div className="text-[13.5px] font-extrabold text-foreground leading-tight mt-0.5 truncate">
            Case Health Check
          </div>
          <div className="flex items-center gap-1.5 mt-1">
            <span
              className={`text-[9.5px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full whitespace-nowrap ${stateBadgeClass}`}
            >
              {stateLabel}
            </span>
            <span className="text-[10px] text-muted-foreground truncate">{stateText}</span>
          </div>
        </div>
        <ChevronDown
          size={15}
          className="text-muted-foreground shrink-0 transition-transform duration-200"
          style={{ transform: open ? "rotate(180deg)" : "rotate(0)" }}
        />
      </button>

      {/* ── Expanded body ───────────────────────────────────────────────── */}
      {open && (
        <div className="border-t border-border p-3 flex flex-col gap-2.5 bg-muted/30">
          {/* Severity counts row — only when risks present */}
          {hasAnsweredQuest && allFlags.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {criticalCount > 0 && (
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${SEV.critical.chipClass}`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                  {criticalCount} critical
                </span>
              )}
              {warningCount > 0 && (
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${SEV.warning.chipClass}`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  {warningCount} warning
                </span>
              )}
              {advisoryCount > 0 && (
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${SEV.advisory.chipClass}`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                  {advisoryCount} note
                </span>
              )}
            </div>
          )}

          {/* Flag rows */}
          {hasAnsweredQuest && allFlags.length > 0 && (
            <div className="flex flex-col gap-1.5">
              {allFlags.map((f) => (
                <FlagRow key={f.id} flag={f} />
              ))}
            </div>
          )}

          {/* CTA — no quest done yet */}
          {!hasAnsweredQuest && onOpenEligibility && (
            <button
              onClick={onOpenEligibility}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-[11.5px] font-semibold transition-colors"
            >
              Start eligibility check <ArrowRight size={12} />
            </button>
          )}

          {/* Review CTA — when risks present */}
          {hasAnsweredQuest && allFlags.length > 0 && onOpenEligibility && (
            <button
              onClick={onOpenEligibility}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-card hover:bg-muted text-[10.5px] font-semibold text-foreground/80"
            >
              Review answers <ArrowRight size={11} />
            </button>
          )}

          <p className="text-[9.5px] text-muted-foreground text-center italic px-2">
            Advisory only, not legal advice.
          </p>
        </div>
      )}
    </div>
  );
}
