"use client";

import React, { useEffect, useState } from "react";
import { Calendar, CheckCircle2, Clock, ExternalLink, Info, AlertTriangle } from "lucide-react";
import type { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";
import type { F4BulletinEvaluation, F4ChargeabilityArea } from "@/lib/visa-checker/f4Bulletin";
import { CustomDropdown } from "@/app/components/shared/CustomDropdown";

interface PriorityDateWaitToolProps {
  tool: {
    eyebrow?: string;
    notes_list?: string[];
  };
  state: WizardState;
  actions: {
    updateMetadata: (data: Record<string, unknown>) => void | Promise<void>;
  };
  guard?: () => boolean;
}

const CHARGEABILITY_OPTIONS: { value: F4ChargeabilityArea; label: string }[] = [
  { value: "All", label: "All Chargeability Areas (includes Pakistan)" },
  { value: "India", label: "India" },
  { value: "Mexico", label: "Mexico" },
  { value: "Philippines", label: "Philippines" },
  { value: "China", label: "China (mainland born)" },
];

function formatBehindDuration(days: number | null): string {
  // Only called when the chart is NOT current for this priority date.
  if (days === null) return "Cutoff unavailable this month";
  // A priority date equal to the cutoff is not current: the bulletin covers EARLIER dates.
  if (days <= 0) return "On the cutoff date, not yet current";
  const years = Math.floor(days / 365);
  const months = Math.min(11, Math.floor((days % 365) / 30));
  if (years > 0) return `~${years}y ${months}m behind cutoff`;
  if (months > 0) return `~${months} months behind cutoff`;
  return `${days} days behind cutoff`;
}

export const PriorityDateWaitTool: React.FC<PriorityDateWaitToolProps> = ({
  tool,
  state,
  actions,
  guard,
}) => {
  const md = (state?.metadata || {}) as Record<string, unknown>;
  const approvalDetails =
    md.approvalDetails && typeof md.approvalDetails === "object"
      ? (md.approvalDetails as Record<string, unknown>)
      : undefined;
  const existingPd = String(
    md.priorityDate ||
      md.uscis_priority_date ||
      approvalDetails?.priorityDate ||
      md.priority_date ||
      ""
  );
  const existingApproval = String(md.approvalDate || approvalDetails?.approvalDate || "");
  const existingArea: F4ChargeabilityArea =
    (md.f4ChargeabilityArea as F4ChargeabilityArea) || "All";
  const existingCurrent = Boolean(md.priorityDateCurrent);

  const [priorityDate, setPriorityDate] = useState(existingPd);
  const [approvalDate, setApprovalDate] = useState(existingApproval);
  const [chargeabilityArea, setChargeabilityArea] =
    useState<F4ChargeabilityArea>(existingArea);
  const [isDateCurrent, setIsDateCurrent] = useState(existingCurrent);
  const [bulletin, setBulletin] = useState<F4BulletinEvaluation | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (priorityDate) params.set("priorityDate", priorityDate);
    params.set("country", chargeabilityArea);

    fetch(`/api/visa-bulletin/f4?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: F4BulletinEvaluation | null) => {
        if (active && data) setBulletin(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [priorityDate, chargeabilityArea]);

  const handleSave = async () => {
    if (guard && !guard()) return;
    if (!priorityDate) return;
    setSaving(true);
    setSavedBanner(false);
    try {
      await actions.updateMetadata({
        priorityDate,
        priority_date: priorityDate,
        uscis_priority_date: priorityDate,
        ...(approvalDate ? { approvalDate } : {}),
        f4ChargeabilityArea: chargeabilityArea,
        priorityDateCurrent: isDateCurrent,
        f4PriorityDateWait: {
          priorityDate,
          approvalDate: approvalDate || null,
          chargeabilityArea,
          priorityDateCurrent: isDateCurrent,
          checkedAt: new Date().toISOString(),
          bulletinMonth: bulletin?.bulletinMonth || null,
        },
      });
      setSavedBanner(true);
    } finally {
      setSaving(false);
    }
  };

  const todayMax = new Date().toISOString().split("T")[0];

  return (
    <div className="mt-4 flex flex-col gap-5">
      {/* Dark Chapter-2 Status Banner */}
      <div className="relative overflow-hidden rounded-[16px] border border-[var(--rv-ch2)]/40 bg-[var(--rv-ch2-module-bg)] p-6 shadow-[0_20px_60px_rgba(12,27,51,0.18),0_4px_16px_rgba(12,27,51,0.12)]">
        <div className="absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-[var(--rv-ch2)] via-[#d99bc4] to-transparent opacity-80" />

        <div className="mb-1.5 text-[10px] font-bold tracking-[0.12em] text-white/45 uppercase">
          {tool?.eyebrow || "F-4 Visa Bulletin Monitor"}
        </div>
        <div className="mb-2 flex items-center gap-2 text-[20px] font-bold text-white/95">
          <Clock size={18} className="shrink-0 text-[#e4a6cf]" />
          <span>
            {bulletin
              ? `Bulletin Snapshot: ${bulletin.bulletinDisplay}`
              : "Check Your F-4 Priority Date"}
          </span>
        </div>
        <p className="mb-5 text-[13px] leading-[1.6] text-white/70">
          Unlike Immediate Relative visas, F-4 sibling petitions have an annual numerical cap.
          NVC opens your case only when your I-130 Priority Date is earlier than the Visa Bulletin cutoff.
        </p>

        {/* Two Cutoff Tiles */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-[12px] border border-white/10 bg-white/[0.05] p-3.5">
            <div className="mb-1 text-[10px] font-bold tracking-wider text-white/50 uppercase">
              Dates for Filing (Chart B - NVC Opens Case)
            </div>
            <div className="text-[18px] font-extrabold text-white">
              {loading && !bulletin
                ? "Loading..."
                : bulletin?.datesForFiling.displayDate || "Unavailable"}
            </div>
            <div className="mt-1 text-[12px] text-white/65">
              {bulletin?.priorityDate
                ? bulletin.datesForFiling.isCurrent
                  ? "Your priority date is past the Dates for Filing cutoff."
                  : formatBehindDuration(bulletin.datesForFiling.daysBehind)
                : "Enter your priority date below to compare"}
            </div>
          </div>

          <div className="rounded-[12px] border border-white/10 bg-white/[0.05] p-3.5">
            <div className="mb-1 text-[10px] font-bold tracking-wider text-white/50 uppercase">
              Final Action Dates (Chart A - Visa Issuance)
            </div>
            <div className="text-[18px] font-extrabold text-white">
              {loading && !bulletin
                ? "Loading..."
                : bulletin?.finalAction.displayDate || "Unavailable"}
            </div>
            <div className="mt-1 text-[12px] text-white/65">
              {bulletin?.priorityDate
                ? bulletin.finalAction.isCurrent
                  ? "Your priority date is current for final visa issuance."
                  : formatBehindDuration(bulletin.finalAction.daysBehind)
                : "Enter your priority date below to compare"}
            </div>
          </div>
        </div>
      </div>

      {/* Priority Date Input & Status Card */}
      <div className="rounded-[16px] border-[1.5px] border-[#d0e4f7] dark:border-border bg-white dark:bg-card p-5 sm:p-6 shadow-[0_4px_24px_rgba(12,27,51,0.06)] dark:shadow-none">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border border-[#d0e4f7] dark:border-blue-800/50 bg-[#e8f1fb] dark:bg-blue-950/50">
            <Calendar size={17} className="text-[#2f6fd4] dark:text-blue-400" />
          </div>
          <div>
            <h3 className="text-[14px] font-bold text-[#0c1b33] dark:text-foreground">
              Your I-130 Priority Date &amp; Case Status
            </h3>
            <p className="text-[12px] text-[#6b8097] dark:text-muted-foreground">
              Find the Priority Date on your Form I-797C Receipt Notice or I-797 Approval Notice.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-bold tracking-wider text-[#6b8097] dark:text-muted-foreground uppercase">
              I-130 Priority Date *
            </span>
            <input
              type="date"
              value={priorityDate}
              max={todayMax}
              onChange={(e) => {
                setPriorityDate(e.target.value);
                setSavedBanner(false);
              }}
              className="min-h-[42px] rounded-[10px] border-[1.5px] border-[#d0e4f7] dark:border-border bg-white dark:bg-background px-3 py-2 text-[13.5px] font-semibold text-[#0c1b33] dark:text-foreground outline-none focus:border-[#3b7dd8] dark:focus:border-blue-500"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[11px] font-bold tracking-wider text-[#6b8097] dark:text-muted-foreground uppercase">
              I-130 Approval Date (Optional, for CSPA)
            </span>
            <input
              type="date"
              value={approvalDate}
              max={todayMax}
              onChange={(e) => {
                setApprovalDate(e.target.value);
                setSavedBanner(false);
              }}
              className="min-h-[42px] rounded-[10px] border-[1.5px] border-[#d0e4f7] dark:border-border bg-white dark:bg-background px-3 py-2 text-[13.5px] font-semibold text-[#0c1b33] dark:text-foreground outline-none focus:border-[#3b7dd8] dark:focus:border-blue-500"
            />
          </label>
        </div>

        <div className="mt-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="f4-pd-chargeability"
              className="text-[11px] font-bold tracking-wider text-[#6b8097] dark:text-muted-foreground uppercase"
            >
              Country of Birth (Chargeability Area)
            </label>
            <CustomDropdown
              id="f4-pd-chargeability"
              value={chargeabilityArea}
              onChange={(val) => {
                setChargeabilityArea(val as F4ChargeabilityArea);
                setSavedBanner(false);
              }}
              options={CHARGEABILITY_OPTIONS}
              maxLabelWidth="max-w-full"
              triggerClassName="min-h-[42px] rounded-[10px] border-[1.5px] border-[#d0e4f7] dark:border-border bg-white dark:bg-background px-3 py-2 text-[13.5px] font-medium text-[#0c1b33] dark:text-foreground shadow-none hover:border-[#3b7dd8] focus:border-[#3b7dd8] focus:ring-0"
            />
          </div>
        </div>

        <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-[10px] border border-[#d0e4f7] dark:border-border bg-[#f8fbff] dark:bg-muted/50 p-3">
          <input
            type="checkbox"
            checked={isDateCurrent}
            onChange={(e) => {
              setIsDateCurrent(e.target.checked);
              setSavedBanner(false);
            }}
            className="mt-0.5 h-4 w-4 accent-[#520a50]"
          />
          <span className="text-[13px] leading-[1.45] text-[#1c2b3a] dark:text-foreground">
            NVC has notified me that my priority date is within the filing window (or I received my NVC Welcome Letter).
          </span>
        </label>

        {isDateCurrent && (
          <div className="mt-3 flex items-start gap-2.5 rounded-[10px] border border-[#f0d98a] dark:border-amber-800/50 bg-[#fef8e8] dark:bg-amber-950/35 p-3">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[#b45309] dark:text-amber-400" />
            <p className="text-[12.5px] leading-[1.45] text-[#8a6200] dark:text-amber-200">
              Once NVC notifies you that a visa is available, INA 203(g) requires you to take action
              (pay fees, submit DS-260, or contact NVC) at least once within 1 year to prevent case termination.
            </p>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <a
            href="https://travel.state.gov/content/travel/en/legal/visa-law0/visa-bulletin.html"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#2f6fd4] dark:text-blue-400 hover:underline"
          >
            <span>Open Official U.S. Visa Bulletin</span>
            <ExternalLink size={13} />
          </a>

          <button
            type="button"
            onClick={handleSave}
            disabled={!priorityDate || saving}
            className="rounded-[10px] bg-[var(--rv-ch2,#520a50)] px-5 py-2.5 text-[13.5px] font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Priority Date Status"}
          </button>
        </div>

        {savedBanner && (
          <div className="mt-3 flex items-center gap-2 rounded-[10px] border border-[#a8d9be] dark:border-emerald-800/50 bg-[#e8f5ef] dark:bg-emerald-950/35 px-3.5 py-2.5 text-[13px] font-medium text-[#15744f] dark:text-emerald-300">
            <CheckCircle2 size={16} className="shrink-0" />
            <span>Priority date details saved to your journey.</span>
          </div>
        )}
      </div>

      {/* Educational Notes */}
      {tool?.notes_list && Array.isArray(tool.notes_list) && tool.notes_list.length > 0 && (
        <div className="rounded-[16px] border-[1.5px] border-[#d0e4f7] dark:border-border bg-[#fafcff] dark:bg-card p-5">
          <div className="mb-2.5 flex items-center gap-2 text-[12px] font-bold tracking-wider text-[#6b8097] dark:text-muted-foreground uppercase">
            <Info size={14} />
            <span>How F-4 Priority Date Waiting Works</span>
          </div>
          <ul className="flex flex-col gap-2">
            {tool.notes_list.map((note: string, idx: number) => (
              <li key={idx} className="flex items-start gap-2 text-[13px] leading-[1.5] text-[#3a4f63] dark:text-muted-foreground">
                <span className="mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#b8d4f0] dark:bg-slate-600" />
                <span>{note}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
