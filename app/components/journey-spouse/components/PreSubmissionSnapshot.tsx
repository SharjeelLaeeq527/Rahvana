"use client";

import React, { useMemo, useState } from "react";
import {
  ClipboardCheck,
  Calendar,
  Globe,
  ShieldAlert,
  AlertTriangle,
  Info,
  CircleCheck,
  CircleDashed,
  ChevronDown,
} from "lucide-react";
import {
  detectRiskFlags,
  detectRiskFlagsFromEligibilityQuest,
  type RiskFlag,
} from "@/lib/case-strength";
import type { ConsistencyBaseline } from "./ConsistencyBaselineCapture";
import type { BeneficiaryBaseline } from "./BeneficiaryResidenceCapture";

interface PreSubmissionSnapshotProps {
  consistencyBaseline?: ConsistencyBaseline | null;
  beneficiaryBaseline?: BeneficiaryBaseline | null;
  filingMethod?: string;
  eligibilityAnswers?: Record<string, Record<string, string | string[]> | undefined> | null;
}

function fmtDate(iso: string | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

interface ChecklistRow {
  label: string;
  value: string;
  captured: boolean;
}

const SEV_STYLE: Record<
  RiskFlag["severity"],
  {
    rowCls: string;
    titleCls: string;
    fgCls: string;
    chipCls: string;
    label: string;
    iconCls: string;
    Icon: React.ComponentType<{ size?: number; className?: string }>;
  }
> = {
  critical: {
    rowCls: "border-destructive/30 bg-destructive/10",
    titleCls: "text-destructive",
    fgCls: "text-destructive/90",
    chipCls: "bg-destructive/15 text-destructive",
    label: "Critical",
    iconCls: "text-destructive",
    Icon: ShieldAlert,
  },
  warning: {
    rowCls: "border-amber-500/30 bg-amber-500/10",
    titleCls: "text-amber-700 dark:text-amber-300",
    fgCls: "text-amber-700/90 dark:text-amber-300/90",
    chipCls: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    label: "Warning",
    iconCls: "text-amber-600 dark:text-amber-400",
    Icon: AlertTriangle,
  },
  advisory: {
    rowCls: "border-blue-500/30 bg-blue-500/10",
    titleCls: "text-blue-700 dark:text-blue-300",
    fgCls: "text-blue-700/90 dark:text-blue-300/90",
    chipCls: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
    label: "Note",
    iconCls: "text-blue-600 dark:text-blue-400",
    Icon: Info,
  },
};

function FlagRow({ flag, defaultOpen }: { flag: RiskFlag; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const s = SEV_STYLE[flag.severity];
  const Icon = s.Icon;
  return (
    <div className={`rounded-[8px] border overflow-hidden ${s.rowCls}`}>
      <button
        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <Icon size={14} className={s.iconCls} />
        <span className={`flex-1 text-[12.5px] font-semibold leading-snug ${s.titleCls}`}>
          {flag.title}
        </span>
        <span
          className={`text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded shrink-0 ${s.chipCls}`}
        >
          {s.label}
        </span>
        <ChevronDown
          size={13}
          style={{
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 0.2s",
          }}
          className={`shrink-0 ${s.iconCls}`}
        />
      </button>
      {open && (
        <div className="px-3 pb-2.5 pt-0.5 border-t border-border/50">
          <p className={`text-[11.5px] leading-relaxed ${s.fgCls}`}>
            {flag.advisory}
          </p>
          <p className="text-[10px] text-muted-foreground mt-1 leading-snug">{flag.source_basis}</p>
        </div>
      )}
    </div>
  );
}

export function PreSubmissionSnapshot({
  consistencyBaseline,
  beneficiaryBaseline,
  filingMethod,
  eligibilityAnswers,
}: PreSubmissionSnapshotProps) {
  const allFlags: RiskFlag[] = useMemo(() => {
    const fromDates = consistencyBaseline?.marriageDate
      ? detectRiskFlags({
          marriage_date: consistencyBaseline.marriageDate,
          petitioner_dob: consistencyBaseline.petitionerDateOfBirth,
          beneficiary_dob: consistencyBaseline.beneficiaryDateOfBirth,
        })
      : [];
    const fromQuest = detectRiskFlagsFromEligibilityQuest(eligibilityAnswers);
    const seen = new Set<string>();
    const out: RiskFlag[] = [];
    for (const f of [...fromDates, ...fromQuest]) {
      if (!seen.has(f.id)) {
        seen.add(f.id);
        out.push(f);
      }
    }
    const order: Record<RiskFlag["severity"], number> = { critical: 0, warning: 1, advisory: 2 };
    return out.sort((a, b) => order[a.severity] - order[b.severity]);
  }, [
    consistencyBaseline?.marriageDate,
    consistencyBaseline?.petitionerDateOfBirth,
    consistencyBaseline?.beneficiaryDateOfBirth,
    eligibilityAnswers,
  ]);

  const criticalCount = allFlags.filter((f) => f.severity === "critical").length;
  const warningCount = allFlags.filter((f) => f.severity === "warning").length;

  const dateRows: ChecklistRow[] = [
    {
      label: "Marriage date",
      value: fmtDate(consistencyBaseline?.marriageDate),
      captured: !!consistencyBaseline?.marriageDate,
    },
    {
      label: "Petitioner date of birth",
      value: fmtDate(consistencyBaseline?.petitionerDateOfBirth),
      captured: !!consistencyBaseline?.petitionerDateOfBirth,
    },
    {
      label: "Beneficiary date of birth",
      value: fmtDate(consistencyBaseline?.beneficiaryDateOfBirth),
      captured: !!consistencyBaseline?.beneficiaryDateOfBirth,
    },
  ];

  const residenceRows: ChecklistRow[] = [
    {
      label: "Current country",
      value: beneficiaryBaseline?.currentCountry ?? "",
      captured: !!beneficiaryBaseline?.currentCountry,
    },
    {
      label: "Current city",
      value: beneficiaryBaseline?.currentCity ?? "",
      captured: !!beneficiaryBaseline?.currentCity,
    },
    {
      label: "Other countries (last 5 yrs)",
      value: beneficiaryBaseline?.additionalCountries?.length
        ? beneficiaryBaseline.additionalCountries.join(", ")
        : "None",
      captured: true,
    },
  ];

  const missingDates = dateRows.filter((r) => !r.captured).length;
  const missingResidence = residenceRows.filter((r) => !r.captured).length;

  return (
    <div className="mt-3" role="region" aria-label="Pre-submission snapshot">
      <div className="rounded-[12px] border-[1.5px] border-border overflow-hidden">
        {/* Header strip */}
        <div className="flex items-center gap-3 px-4 py-3 bg-muted/40 border-b border-border">
          <ClipboardCheck size={15} className="shrink-0 text-blue-600 dark:text-blue-400" />
          <span className="text-[13px] font-semibold text-foreground flex-1">
            Pre-submission snapshot
          </span>
          {filingMethod && (
            <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/30">
              {filingMethod}
            </span>
          )}
        </div>

        <div className="p-3 sm:p-4 flex flex-col gap-4 bg-card">
          {/* Risk flags — only when present */}
          {allFlags.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <ShieldAlert
                  size={13}
                  className={criticalCount > 0 ? "text-destructive" : "text-amber-600 dark:text-amber-400"}
                />
                <span className="text-[11.5px] font-bold text-foreground flex-1">
                  Outstanding risk signals
                </span>
                <div className="flex items-center gap-1">
                  {criticalCount > 0 && (
                    <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-full bg-destructive/15 text-destructive">
                      {criticalCount} critical
                    </span>
                  )}
                  {warningCount > 0 && (
                    <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                      {warningCount} warning
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                {allFlags.map((f) => (
                  <FlagRow key={f.id} flag={f} defaultOpen={false} />
                ))}
              </div>
            </div>
          )}

          {/* Key dates */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Calendar size={13} className="text-blue-600 dark:text-blue-400" />
              <span className="text-[11.5px] font-bold text-foreground flex-1">
                Key dates, I-130
              </span>
              {missingDates > 0 && (
                <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  {missingDates} missing
                </span>
              )}
            </div>
            <div className="rounded-[8px] border border-border bg-background divide-y divide-border/60">
              {dateRows.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between px-3 py-2.5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {row.captured ? (
                      <CircleCheck size={13} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <CircleDashed size={13} className="shrink-0 text-muted-foreground/60" />
                    )}
                    <span className="text-[12px] text-muted-foreground truncate">{row.label}</span>
                  </div>
                  <span
                    className={`text-[12px] font-semibold whitespace-nowrap ${
                      row.captured ? "text-foreground" : "text-muted-foreground/60"
                    }`}
                  >
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Beneficiary residence */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Globe size={13} className="text-teal-700 dark:text-teal-400" />
              <span className="text-[11.5px] font-bold text-foreground flex-1">
                Beneficiary residence, I-130A
              </span>
              {missingResidence > 0 && (
                <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  {missingResidence} missing
                </span>
              )}
            </div>
            <div className="rounded-[8px] border border-border bg-background divide-y divide-border/60">
              {residenceRows.map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between px-3 py-2.5 gap-3"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {row.captured ? (
                      <CircleCheck size={13} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <CircleDashed size={13} className="shrink-0 text-muted-foreground/60" />
                    )}
                    <span className="text-[12px] text-muted-foreground truncate">{row.label}</span>
                  </div>
                  <span
                    className={`text-[12px] font-semibold text-right max-w-[55%] ${
                      row.captured ? "text-foreground" : "text-muted-foreground/60"
                    }`}
                  >
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Submit reminder */}
          <div className="rounded-[8px] border border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300 p-3 text-[11.5px] leading-relaxed">
            <strong>Before clicking Submit on USCIS:</strong> confirm names, dates, and addresses on
            the portal review screen match the values above.
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 border-t border-border bg-muted/40">
          <p className="text-[10.5px] text-muted-foreground leading-snug">
            Advisory only, not legal advice. Values reflect only what you captured in Rahvana.
          </p>
        </div>
      </div>
    </div>
  );
}
