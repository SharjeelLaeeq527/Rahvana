"use client";

import React, { useState } from "react";
import { ShieldAlert, AlertTriangle, Info, ChevronDown } from "lucide-react";
import { detectRiskFlagsFromEligibilityQuest } from "@/lib/case-strength";
import type { RiskFlag } from "@/lib/case-strength";

interface EligibilityRiskBannerProps {
  answers: Record<string, Record<string, string | string[]> | undefined> | null | undefined;
  /** If true, renders as a compact side-panel card (narrower, no disclaimer footer) */
  compact?: boolean;
}

const SEV: Record<
  RiskFlag["severity"],
  {
    dot: string;
    rowClass: string;
    borderClass: string;
    titleClass: string;
    chipClass: string;
    label: string;
    Icon: React.ComponentType<{ size?: number; className?: string }>;
    iconClass: string;
  }
> = {
  critical: {
    dot: "bg-red-500",
    rowClass: "border-destructive/30 bg-destructive/5 dark:bg-destructive/10",
    borderClass: "border-destructive/20",
    titleClass: "text-destructive",
    chipClass: "bg-destructive/15 text-destructive",
    label: "Important",
    Icon: ShieldAlert,
    iconClass: "text-destructive",
  },
  warning: {
    dot: "bg-amber-400",
    rowClass: "border-amber-500/30 bg-amber-500/5 dark:bg-amber-500/10",
    borderClass: "border-amber-500/20",
    titleClass: "text-amber-800 dark:text-amber-300",
    chipClass: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
    label: "Be careful",
    Icon: AlertTriangle,
    iconClass: "text-amber-600 dark:text-amber-400",
  },
  advisory: {
    dot: "bg-blue-400",
    rowClass: "border-primary/30 bg-primary/5 dark:bg-primary/10",
    borderClass: "border-primary/20",
    titleClass: "text-primary",
    chipClass: "bg-primary/15 text-primary",
    label: "FYI",
    Icon: Info,
    iconClass: "text-primary",
  },
};

function FlagRow({ flag, defaultOpen }: { flag: RiskFlag; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const s = SEV[flag.severity];
  const Icon = s.Icon;

  return (
    <div className={`rounded-[10px] border overflow-hidden ${s.rowClass}`}>
      {/* Header row — always visible */}
      <button
        className="w-full flex items-center gap-3 px-3.5 py-3 text-left"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <Icon size={15} className={`shrink-0 ${s.iconClass}`} />

        <span className={`flex-1 text-[13px] font-semibold leading-snug ${s.titleClass}`}>
          {flag.title}
        </span>

        <span
          className={`text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded shrink-0 ${s.chipClass}`}
        >
          {s.label}
        </span>

        <ChevronDown
          size={14}
          className={`shrink-0 transition-transform duration-200 ${s.iconClass}`}
          style={{
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
          }}
        />
      </button>

      {/* Expanded detail — simple advisory only, source hidden */}
      {open && (
        <div className={`px-3.5 pb-2.5 pt-0.5 border-t ${s.borderClass}`}>
          <p className={`text-[11.5px] leading-relaxed opacity-85 ${s.titleClass}`}>
            {flag.advisory}
          </p>
        </div>
      )}
    </div>
  );
}

export function EligibilityRiskBanner({ answers, compact = false }: EligibilityRiskBannerProps) {
  const flags = detectRiskFlagsFromEligibilityQuest(answers);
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
          ? "rounded-2xl border border-border bg-card shadow-sm overflow-hidden"
          : "mt-6 rounded-[14px] border-[1.5px] border-border bg-card overflow-hidden"
      }
      role="region"
      aria-label="Eligibility risk advisories"
    >
      {/* Header strip */}
      <div
        className={`flex items-center gap-2 border-b border-border bg-muted/40 ${compact ? "px-3 py-2.5" : "px-4 py-3 gap-3"}`}
      >
        <ShieldAlert size={compact ? 13 : 15} className="shrink-0 text-destructive" />
        <span
          className={`font-semibold text-foreground flex-1 ${compact ? "text-[11.5px]" : "text-[13px]"}`}
        >
          {flags.length} thing{flags.length === 1 ? "" : "s"} to check
        </span>
        <div className="flex items-center gap-1">
          {criticalCount > 0 && (
            <span
              className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded-full ${SEV.critical.chipClass}`}
            >
              {criticalCount}c
            </span>
          )}
          {warningCount > 0 && (
            <span
              className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded-full ${SEV.warning.chipClass}`}
            >
              {warningCount}w
            </span>
          )}
          {advisoryCount > 0 && (
            <span
              className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded-full ${SEV.advisory.chipClass}`}
            >
              {advisoryCount}n
            </span>
          )}
        </div>
      </div>

      {/* Flag rows — collapsed by default */}
      <div
        className={`flex flex-col bg-card ${compact ? "gap-1.5 p-2" : "gap-2 p-3"}`}
      >
        {sorted.map((flag) => (
          <FlagRow key={flag.id} flag={flag} defaultOpen={false} />
        ))}
      </div>

      {/* Footer disclaimer — full banner only */}
      {!compact && (
        <div className="px-4 py-2.5 border-t border-border bg-muted/40">
          <p className="text-[10.5px] text-muted-foreground leading-snug">
            Follow the steps shown above to fix these. Rahvana will guide you through each one.
          </p>
        </div>
      )}
    </div>
  );
}
