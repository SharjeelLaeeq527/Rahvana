"use client";

import React, { useState } from "react";
import { ShieldAlert, AlertTriangle, Info, ChevronDown } from "lucide-react";
import type { RiskFlag } from "@/lib/case-strength";
import { resolveCaseStrengthProfile } from "@/lib/case-strength/categories";

interface EligibilityRiskBannerProps {
  answers: Record<string, Record<string, string | string[]> | undefined> | null | undefined;
  /**
   * Visa journey type (e.g. "IR1", "IR5"). Selects the correct eligibility
   * detector — IR-5's quest uses different question ids/polarity than IR-1, so
   * using the wrong one produces false alerts. Defaults to IR-1 when omitted.
   */
  journeyType?: string;
  /** If true, renders as a compact side-panel card (narrower, no disclaimer footer) */
  compact?: boolean;
}

const SEV: Record<
  RiskFlag["severity"],
  {
    dot: string;
    rowBg: string;
    rowBorder: string;
    titleColor: string;
    chipBg: string;
    chipCls: string;
    label: string;
    Icon: React.ComponentType<{ size?: number; className?: string }>;
    iconCls: string;
    rowCls: string;
    titleCls: string;
  }
> = {
  critical: {
    dot: "bg-red-500",
    rowCls: "bg-[#fff8f8] dark:bg-rose-950/30 border-[#fecaca] dark:border-rose-900/50",
    titleCls: "text-[#991b1b] dark:text-rose-200",
    chipCls: "bg-[#fee2e2] dark:bg-rose-950/50 text-[#7f1d1d] dark:text-rose-200",
    label: "Important",
    Icon: ShieldAlert,
    iconCls: "text-[#dc2626] dark:text-rose-400",
  },
  warning: {
    dot: "bg-amber-400",
    rowCls: "bg-[#fffdf5] dark:bg-amber-950/30 border-[#fde68a] dark:border-amber-900/50",
    titleCls: "text-[#92400e] dark:text-amber-200",
    chipCls: "bg-[#fef3c7] dark:bg-amber-950/50 text-[#78350f] dark:text-amber-200",
    label: "Be careful",
    Icon: AlertTriangle,
    iconCls: "text-[#d97706] dark:text-amber-400",
  },
  advisory: {
    dot: "bg-blue-400",
    rowCls: "bg-[#f8fbff] dark:bg-blue-950/30 border-[#bfdbfe] dark:border-blue-900/50",
    titleCls: "text-[#1e40af] dark:text-blue-200",
    chipCls: "bg-[#dbeafe] dark:bg-blue-950/50 text-[#1e3a8a] dark:text-blue-200",
    label: "FYI",
    Icon: Info,
    iconCls: "text-[#3b82f6] dark:text-blue-400",
  },
};

function FlagRow({ flag, defaultOpen }: { flag: RiskFlag; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const s = SEV[flag.severity];
  const Icon = s.Icon;

  return (
    <div
      className={`rounded-[10px] border overflow-hidden ${s.rowCls}`}
    >
      {/* Header row — always visible */}
      <button
        type="button"
        className="w-full px-3.5 py-3 text-left"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Icon size={14} className={`shrink-0 ${s.iconCls}`} />
            <span
              className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold tracking-wide uppercase shrink-0 ${s.chipCls}`}
            >
              {s.label}
            </span>
          </div>
          <ChevronDown
            size={14}
            className={`shrink-0 transition-transform duration-200 ${s.iconCls}`}
            style={{
              transform: open ? "rotate(180deg)" : "rotate(0deg)",
            }}
          />
        </div>

        <div className={`text-[13px] font-semibold leading-snug ${s.titleCls}`}>
          {flag.title}
        </div>
      </button>

      {/* Expanded detail — simple advisory only, source hidden */}
      {open && (
        <div className="border-t border-current/15 px-3.5 pt-2 pb-2.5">
          <p className={`text-[11.5px] leading-relaxed opacity-90 ${s.titleCls}`}>
            {flag.advisory}
          </p>
        </div>
      )}
    </div>
  );
}

export function EligibilityRiskBanner({
  answers,
  journeyType,
  compact = false,
}: EligibilityRiskBannerProps) {
  const flags = resolveCaseStrengthProfile(journeyType).detectEligibilityRisks(answers);
  if (flags.length === 0) return null;

  const order: Record<RiskFlag["severity"], number> = { critical: 0, warning: 1, advisory: 2 };
  const sorted = [...flags].sort((a, b) => order[a.severity] - order[b.severity]);

  const criticalCount = sorted.filter((f) => f.severity === "critical").length;
  const warningCount = sorted.filter((f) => f.severity === "warning").length;
  const advisoryCount = sorted.filter((f) => f.severity === "advisory").length;

  return (
    <div
      className={
        compact
          ? "rounded-2xl border border-slate-200 dark:border-border bg-white dark:bg-card shadow-sm overflow-hidden"
          : "mt-6 rounded-[14px] border-[1.5px] border-[#e7e5e4] dark:border-border overflow-hidden"
      }
      role="region"
      aria-label="Eligibility risk advisories"
    >
      {/* Header strip */}
      <div
        className={`flex items-center gap-2 bg-[#fafaf9] dark:bg-muted/30 border-b border-[#f0ece8] dark:border-border ${compact ? "px-3 py-2.5" : "px-4 py-3 gap-3"}`}
      >
        <ShieldAlert size={compact ? 13 : 15} className="shrink-0 text-[#991b1b] dark:text-rose-400" />
        <span
          className={`font-semibold text-[#1c1917] dark:text-foreground flex-1 ${compact ? "text-[11.5px]" : "text-[13px]"}`}
        >
          {flags.length} thing{flags.length === 1 ? "" : "s"} to check
        </span>
        <div className="flex items-center gap-1">
          {criticalCount > 0 && (
            <span
              className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded-full ${SEV.critical.chipCls}`}
            >
              {criticalCount}c
            </span>
          )}
          {warningCount > 0 && (
            <span
              className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded-full ${SEV.warning.chipCls}`}
            >
              {warningCount}w
            </span>
          )}
          {advisoryCount > 0 && (
            <span
              className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded-full ${SEV.advisory.chipCls}`}
            >
              {advisoryCount}n
            </span>
          )}
        </div>
      </div>

      {/* Flag rows — collapsed by default */}
      <div
        className={`flex flex-col bg-[#fefefe] dark:bg-card ${compact ? "gap-1.5 p-2" : "gap-2 p-3"}`}
      >
        {sorted.map((flag) => (
          <FlagRow key={flag.id} flag={flag} defaultOpen={false} />
        ))}
      </div>

      {/* Footer disclaimer — full banner only */}
      {!compact && (
        <div
          className="px-4 py-2.5 border-t border-[#f0ece8] dark:border-border bg-[#fafaf9] dark:bg-muted/30"
        >
          <p className="text-[10.5px] text-[#a8a29e] dark:text-muted-foreground leading-snug">
            Follow the steps shown above to fix these. Rahvana will guide you through each one.
          </p>
        </div>
      )}
    </div>
  );
}
