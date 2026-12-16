/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { useState } from "react";
import {
  FileText,
  Info,
  FolderOpen,
  AlertTriangle,
  Mail,
  ArrowRight,
  CheckCircle,
  XCircle,
  MapPin,
  Clock,
} from "lucide-react";
import { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";

// ─── Icon map ─────────────────────────────────────────────────────────────────
const ICON_MAP: Record<string, React.ReactNode> = {
  document: <FileText className="h-5 w-5" />,
  info: <Info className="h-5 w-5" />,
  folder: <FolderOpen className="h-5 w-5" />,
  alert: <AlertTriangle className="h-5 w-5" />,
  mail: <Mail className="h-5 w-5" />,
  check: <CheckCircle className="h-5 w-5" />,
  "x-circle": <XCircle className="h-5 w-5" />,
};

const SEVERITY_STYLES: Record<
  string,
  { card: string; iconBg: string; iconColor: string; badge: string }
> = {
  standard: {
    card: "border-border bg-card hover:border-primary hover:shadow-[0_6px_24px_rgba(47,111,212,0.12)]",
    iconBg: "bg-[#e8f1fb] border-[#d0e4f7] dark:bg-blue-950/40 dark:border-blue-800/50",
    iconColor: "text-[#2f6fd4] dark:text-blue-400",
    badge: "bg-[#e8f1fb] text-[#2d4a6e] dark:bg-blue-950/40 dark:text-blue-200",
  },
  serious: {
    card: "border-[#fca5a5] bg-[#fff8f8] hover:border-[#b91c1c] dark:border-red-800/50 dark:bg-red-950/30 dark:hover:border-red-500 hover:shadow-[0_6px_24px_rgba(185,28,28,0.1)]",
    iconBg: "bg-[#fee2e2] border-[#fca5a5] dark:bg-red-900/40 dark:border-red-700/50",
    iconColor: "text-[#b91c1c] dark:text-red-300",
    badge: "bg-[#fee2e2] text-[#7f1d1d] dark:bg-red-900/50 dark:text-red-200",
  },
  success: {
    card: "border-[#a8d9be] bg-[#f0faf5] hover:border-[#15744f] dark:border-emerald-800/50 dark:bg-emerald-950/30 dark:hover:border-emerald-500 hover:shadow-[0_6px_24px_rgba(21,116,79,0.1)]",
    iconBg: "bg-[#d1f0e2] border-[#a8d9be] dark:bg-emerald-900/40 dark:border-emerald-700/50",
    iconColor: "text-[#15744f] dark:text-emerald-300",
    badge: "bg-[#d1f0e2] text-[#0d5c3a] dark:bg-emerald-900/50 dark:text-emerald-200",
  },
};

const SELECTED_STYLES: Record<string, { card: string; iconBg: string; iconColor: string }> = {
  standard: {
    card: "border-[#2f6fd4] bg-[#eff6ff] dark:border-blue-500 dark:bg-blue-950/45 shadow-[0_0_0_3px_rgba(47,111,212,0.15)]",
    iconBg: "bg-[#2f6fd4] border-[#2f6fd4]",
    iconColor: "text-white",
  },
  serious: {
    card: "border-[#b91c1c] bg-[#fff1f2] dark:border-red-500 dark:bg-red-950/45 shadow-[0_0_0_3px_rgba(185,28,28,0.12)]",
    iconBg: "bg-[#b91c1c] border-[#b91c1c]",
    iconColor: "text-white",
  },
  success: {
    card: "border-[#15744f] bg-[#e8f5ef] dark:border-emerald-500 dark:bg-emerald-950/45 shadow-[0_0_0_3px_rgba(21,116,79,0.15)]",
    iconBg: "bg-[#15744f] border-[#15744f]",
    iconColor: "text-white",
  },
};

interface NoticeTriageToolProps {
  tool: any;
  state: WizardState;
  actions: {
    updateMetadata: (data: Record<string, unknown>) => void;
  };
  guard?: () => boolean;
}

export const NoticeTriageTool: React.FC<NoticeTriageToolProps> = ({
  tool,
  state,
  actions,
  guard,
}) => {
  const savedType = (state?.metadata?.uscisNoticeType as string) ?? "";
  const [selected, setSelected] = useState<string>(savedType);
  const [confirming, setConfirming] = useState(false);

  const handleSelect = (type: string) => {
    if (guard && !guard()) return;
    setSelected(type);
    setConfirming(false);
  };

  const handleConfirm = async () => {
    if (!selected) return;
    if (guard && !guard()) return;
    setConfirming(true);
    await actions.updateMetadata({ uscisNoticeType: selected });
    setConfirming(false);
  };

  const alreadySaved = savedType !== "" && savedType === selected;

  const noticeTypes: any[] = tool.notice_types ?? [];
  const whereToFind = tool.where_to_find;
  const deadlineWarning = tool.deadline_warning;
  const introCard = tool.intro_card;
  const alert = tool.alert;

  return (
    <div className="flex w-full max-w-[680px] flex-col px-4 pt-2 pb-10 sm:px-6 md:px-8">
      {/* Alert banner */}
      {alert && (
        <div
          className={`mb-6 flex items-start gap-3 rounded-2xl border-[1.5px] p-4 ${
            alert.type === "warning"
              ? "bg-[#fef9e7] border-[#f0d98a] dark:bg-amber-950/35 dark:border-amber-700/50"
              : "bg-[#eff6ff] border-[#bfdbfe] dark:bg-blue-950/35 dark:border-blue-800/50"
          }`}
        >
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              alert.type === "warning"
                ? "bg-[#fde8d4] text-[#b45309] dark:bg-amber-900/40 dark:text-amber-300"
                : "bg-[#dbeafe] text-[#1d4ed8] dark:bg-blue-900/40 dark:text-blue-300"
            }`}
          >
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <div
              className={`mb-0.5 text-[14px] font-semibold ${
                alert.type === "warning" ? "text-[#78350f] dark:text-amber-200" : "text-[#1e3a5f] dark:text-blue-200"
              }`}
            >
              {alert.heading}
            </div>
            <p
              className={`text-[13px] leading-[1.65] ${
                alert.type === "warning" ? "text-[#92400e] dark:text-amber-300" : "text-[#1e40af] dark:text-blue-300"
              }`}
            >
              {alert.body}
            </p>
          </div>
        </div>
      )}

      {/* Intro card */}
      {introCard && (
        <div
          className="mb-6 rounded-2xl border border-border bg-card p-4"
        >
          <div className="mb-1 text-[14px] font-semibold text-foreground">{introCard.heading}</div>
          <p className="text-[13px] leading-[1.65] text-muted-foreground">{introCard.body}</p>
        </div>
      )}

      {/* Notice type selector */}
      <h2 className="mb-3 text-[17px] font-semibold text-foreground">
        What type of notice did you receive?
      </h2>
      <div className="mb-5 flex flex-col gap-3">
        {noticeTypes.map((notice: any) => {
          const isSelected = selected === notice.type;
          const styles = isSelected
            ? SELECTED_STYLES[notice.severity] ?? SELECTED_STYLES.standard
            : SEVERITY_STYLES[notice.severity] ?? SEVERITY_STYLES.standard;

          return (
            <button
              key={notice.type}
              type="button"
              onClick={() => handleSelect(notice.type)}
              className={`group relative flex w-full cursor-pointer items-start gap-4 rounded-2xl border-[1.5px] p-4 text-left transition-all duration-200 select-none ${
                isSelected ? styles.card : (SEVERITY_STYLES[notice.severity] ?? SEVERITY_STYLES.standard).card
              }`}
            >
              {/* Radio indicator */}
              <div
                className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200"
                style={{
                  borderColor: isSelected
                    ? notice.severity === "serious"
                      ? "#b91c1c"
                      : "#2f6fd4"
                    : "#d0e4f7",
                  background: isSelected
                    ? notice.severity === "serious"
                      ? "#b91c1c"
                      : "#2f6fd4"
                    : "transparent",
                }}
              >
                {isSelected && <div className="h-2 w-2 rounded-full bg-white" />}
              </div>

              {/* Icon */}
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-all duration-200 ${
                  isSelected
                    ? styles.iconBg + " " + styles.iconColor
                    : (SEVERITY_STYLES[notice.severity] ?? SEVERITY_STYLES.standard).iconBg + " " +
                      (SEVERITY_STYLES[notice.severity] ?? SEVERITY_STYLES.standard).iconColor
                }`}
              >
                {ICON_MAP[notice.icon] ?? <FileText className="h-5 w-5" />}
              </div>

              <div className="min-w-0 flex-1">
                <div className="mb-0.5 flex items-center gap-2 flex-wrap">
                  <span className="text-[14px] font-semibold text-foreground">{notice.label}</span>
                  {notice.severity === "serious" && (
                    <span className="rounded-full bg-[#fee2e2] dark:bg-red-900/50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#7f1d1d] dark:text-red-200">
                      Serious
                    </span>
                  )}
                </div>
                <p className="text-[13px] leading-[1.6] text-muted-foreground">{notice.description}</p>
                {/* {isSelected && notice.cta && (
                  <div className="mt-2 flex items-center gap-1 text-[12px] font-semibold"
                    style={{ color: notice.severity === "serious" ? "#b91c1c" : "#2f6fd4" }}>
                    <span>{notice.cta}</span>
                    <ArrowRight className="h-3 w-3" />
                  </div>
                )} */}
              </div>
            </button>
          );
        })}
      </div>

      {/* Confirm button */}
      {selected && (
        <div className="animate-in fade-in slide-in-from-bottom-2 mb-6 duration-300">
          {alreadySaved ? (
            <div
              className="flex items-center gap-3 rounded-2xl border border-[#a8d9be] bg-[#e8f5ef] dark:border-emerald-800/50 dark:bg-emerald-950/35 px-5 py-4"
            >
              <CheckCircle className="h-5 w-5 shrink-0 text-[#15744f] dark:text-emerald-300" />
              <div>
                <div className="text-[14px] font-semibold text-[#15744f] dark:text-emerald-300">Notice type saved</div>
                <p className="text-[12.5px] text-[#2a6644] dark:text-emerald-200">
                  Rahvana is now guiding you based on your{" "}
                  <strong>{noticeTypes.find((n) => n.type === selected)?.label ?? selected}</strong>.
                  Check the next step in your journey.
                </p>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={confirming}
              onClick={handleConfirm}
              className="flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-[14px] font-semibold text-white transition-all"
              style={{
                background: noticeTypes.find((n) => n.type === selected)?.severity === "serious"
                  ? "#b91c1c"
                  : noticeTypes.find((n) => n.type === selected)?.severity === "success"
                  ? "#15744f"
                  : "#2f6fd4",
                cursor: selected ? "pointer" : "not-allowed",
              }}
            >
              {confirming ? (
                <span className="opacity-70">Saving…</span>
              ) : (
                <>
                  <span>
                    Confirm — I received a{" "}
                    {noticeTypes.find((n) => n.type === selected)?.label?.split("—")[0]?.trim() ?? selected.toUpperCase()}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Where to find your notice */}
      {whereToFind && (
        <div className="mb-5">
          <div className="mb-2 flex items-center gap-2">
            <MapPin className="h-4 w-4 text-muted-foreground" />
            <span className="text-[13px] font-semibold text-foreground">{whereToFind.title}</span>
          </div>
          <div className="flex flex-col gap-2">
            {whereToFind.items.map((item: any, i: number) => (
              <div
                key={i}
                className="rounded-xl border border-border bg-card px-4 py-3"
              >
                <div className="mb-0.5 text-[12px] font-bold uppercase tracking-wider text-[#2f6fd4] dark:text-blue-400">
                  {item.source}
                </div>
                <p className="text-[12.5px] leading-[1.6] text-muted-foreground">{item.detail}</p>
              </div>
            ))}
          </div>
          {whereToFind.note && (
            <p className="mt-2 text-[12px] leading-[1.6] text-muted-foreground italic">
              {whereToFind.note}
            </p>
          )}
        </div>
      )}

      {/* Deadline warning */}
      {deadlineWarning && (
        <div
          className="flex items-start gap-3 rounded-xl px-4 py-3.5 bg-[#fef9e7] border-[1.5px] border-[#f0d98a] dark:bg-amber-950/35 dark:border-amber-700/50"
        >
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309] dark:text-amber-300" />
          <div>
            <div className="mb-0.5 text-[13px] font-semibold text-[#78350f] dark:text-amber-200">
              {deadlineWarning.heading}
            </div>
            <p className="text-[12.5px] leading-[1.65] text-[#92400e] dark:text-amber-300">{deadlineWarning.body}</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default NoticeTriageTool;
