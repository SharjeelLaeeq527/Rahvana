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
    rowCls: string;
    borderCls: string;
    titleCls: string;
    fgCls: string;
    chipCls: string;
    label: string;
    iconCls: string;
    Icon: React.ComponentType<{ size?: number; color?: string; className?: string }>;
  }
> = {
  critical: {
    rowCls: "bg-[#fff8f8] dark:bg-rose-950/30 border-[#fecaca] dark:border-rose-900/50",
    borderCls: "border-[#fecaca] dark:border-rose-900/50",
    titleCls: "text-[#991b1b] dark:text-rose-200",
    fgCls: "text-[#7f1d1d] dark:text-rose-300",
    chipCls: "bg-[#fee2e2] dark:bg-rose-950/50 text-[#7f1d1d] dark:text-rose-200",
    label: "Critical",
    iconCls: "text-[#dc2626] dark:text-rose-400",
    Icon: ShieldAlert,
  },
  warning: {
    rowCls: "bg-[#fffdf5] dark:bg-amber-950/30 border-[#fde68a] dark:border-amber-900/50",
    borderCls: "border-[#fde68a] dark:border-amber-900/50",
    titleCls: "text-[#92400e] dark:text-amber-200",
    fgCls: "text-[#78350f] dark:text-amber-300",
    chipCls: "bg-[#fef3c7] dark:bg-amber-950/50 text-[#78350f] dark:text-amber-200",
    label: "Warning",
    iconCls: "text-[#d97706] dark:text-amber-400",
    Icon: AlertTriangle,
  },
  advisory: {
    rowCls: "bg-[#f8fbff] dark:bg-blue-950/30 border-[#bfdbfe] dark:border-blue-900/50",
    borderCls: "border-[#bfdbfe] dark:border-blue-900/50",
    titleCls: "text-[#1e40af] dark:text-blue-200",
    fgCls: "text-[#1e3a8a] dark:text-blue-300",
    chipCls: "bg-[#dbeafe] dark:bg-blue-950/50 text-[#1e3a8a] dark:text-blue-200",
    label: "Note",
    iconCls: "text-[#3b82f6] dark:text-blue-400",
    Icon: Info,
  },
};

// ─── Risk indicator (mirrors DocCaseStrengthMeter's ScoreRing visual weight) ──

function RiskIndicator({ count, color, label }: { count: number; color: string; label: string }) {
  return (
    <div
      className="relative shrink-0 flex flex-col items-center justify-center"
      style={{ width: 64, height: 64 }}
    >
      <div
        className="w-12 h-12 rounded-full flex items-center justify-center border-2"
        style={{ borderColor: color, background: `${color}10` }}
      >
        <span className="text-[16px] font-black leading-none" style={{ color }}>
          {count}
        </span>
      </div>
      <span className="text-[7.5px] text-slate-400 dark:text-muted-foreground font-bold uppercase tracking-wider mt-0.5">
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
    <div className={`rounded-[10px] border overflow-hidden ${s.rowCls}`}>
      <button
        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left hover:brightness-[0.98] dark:hover:brightness-110 transition-all"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <Icon size={13} className={`shrink-0 ${s.iconCls}`} />
        <span className={`flex-1 text-[11.5px] font-semibold leading-snug ${s.titleCls}`}>
          {flag.title}
        </span>
        <ChevronDown
          size={12}
          className={`shrink-0 ${s.iconCls}`}
          style={{
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 0.2s",
          }}
        />
      </button>
      {open && (
        <div className={`px-3 pb-2.5 pt-0.5 border-t ${s.borderCls}`}>
          <p className={`text-[11px] leading-relaxed ${s.fgCls}`}>
            {flag.advisory}
          </p>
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
  let stateColor: string;
  let stateText: string;
  let StateIcon: React.ComponentType<{ size?: number; color?: string; className?: string }>;

  if (!hasAnsweredQuest) {
    // On dashboard: hide when not started — no point showing empty panel
    if (defaultCollapsed) return null;
    stateLabel = "Take check";
    stateColor = "#64748b";
    stateText = "Answer a few questions to find any case risks";
    StateIcon = ClipboardList;
  } else if (allFlags.length === 0) {
    // Dashboard: hide when clean — no risks = no panel needed
    if (defaultCollapsed) return null;
    stateLabel = "All good";
    stateColor = "#059669";
    stateText = "No issues found in your case";
    StateIcon = ShieldCheck;
  } else if (criticalCount > 0) {
    stateLabel = `${allFlags.length} to fix`;
    stateColor = "#dc2626";
    stateText = "Important issues found, please review";
    StateIcon = ShieldAlert;
  } else if (warningCount > 0) {
    stateLabel = `${allFlags.length} to review`;
    stateColor = "#d97706";
    stateText = "Some things to be careful about";
    StateIcon = AlertTriangle;
  } else {
    stateLabel = "Notes";
    stateColor = "#3b82f6";
    stateText = "A few things worth knowing";
    StateIcon = Info;
  }

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-border bg-white dark:bg-card shadow-sm overflow-hidden">
      {/* ── Compact header (always visible) — matches DocCaseStrengthMeter ─── */}
      <button
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50/60 dark:hover:bg-muted/50 transition-colors ${
          open ? "bg-white dark:bg-card" : "bg-[#fafbfc] dark:bg-muted/30"
        }`}
        aria-expanded={open}
      >
        {/* Indicator — matches ScoreRing dimensions in DocCaseStrengthMeter */}
        {hasAnsweredQuest && allFlags.length > 0 ? (
          <RiskIndicator count={allFlags.length} color={stateColor} label="risks" />
        ) : (
          <div
            className="relative shrink-0 flex items-center justify-center"
            style={{ width: 64, height: 64 }}
          >
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center border-2"
              style={{ borderColor: stateColor, background: `${stateColor}10` }}
            >
              <StateIcon size={20} color={stateColor} />
            </div>
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-slate-400 dark:text-muted-foreground leading-tight">
            {contextLabel}
          </div>
          <div className="text-[13.5px] font-extrabold text-slate-900 dark:text-foreground leading-tight mt-0.5 truncate">
            Case Health Check
          </div>
          <div className="flex items-center gap-1.5 mt-1">
            <span
              className="text-[9.5px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full whitespace-nowrap"
              style={{
                background: `${stateColor}15`,
                color: stateColor,
                border: `1px solid ${stateColor}33`,
              }}
            >
              {stateLabel}
            </span>
            <span className="text-[10px] text-slate-500 dark:text-muted-foreground truncate">{stateText}</span>
          </div>
        </div>
        <ChevronDown
          size={15}
          className="text-slate-400 dark:text-muted-foreground shrink-0 transition-transform duration-200"
          style={{ transform: open ? "rotate(180deg)" : "rotate(0)" }}
        />
      </button>

      {/* ── Expanded body ───────────────────────────────────────────────── */}
      {open && (
        <div className="border-t border-slate-100 dark:border-border p-3 flex flex-col gap-2.5 bg-[#fafbfc] dark:bg-muted/20">
          {/* Severity counts row — only when risks present */}
          {hasAnsweredQuest && allFlags.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {criticalCount > 0 && (
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${SEV.critical.chipCls}`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                  {criticalCount} critical
                </span>
              )}
              {warningCount > 0 && (
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${SEV.warning.chipCls}`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  {warningCount} warning
                </span>
              )}
              {advisoryCount > 0 && (
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${SEV.advisory.chipCls}`}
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
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white text-[11.5px] font-semibold transition-colors"
            >
              Start eligibility check <ArrowRight size={12} />
            </button>
          )}

          {/* Review CTA — when risks present */}
          {hasAnsweredQuest && allFlags.length > 0 && onOpenEligibility && (
            <button
              onClick={onOpenEligibility}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-border bg-white dark:bg-card hover:bg-slate-50 dark:hover:bg-muted text-[10.5px] font-semibold text-slate-700 dark:text-foreground"
            >
              Review answers <ArrowRight size={11} />
            </button>
          )}

          <p className="text-[9.5px] text-slate-400 dark:text-muted-foreground text-center italic px-2">
            Advisory only, not legal advice.
          </p>
        </div>
      )}
    </div>
  );
}
