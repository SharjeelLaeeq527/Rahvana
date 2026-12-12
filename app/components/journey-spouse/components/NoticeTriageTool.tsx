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
    card: "border-border bg-card hover:border-blue-500 hover:shadow-md",
    iconBg: "bg-blue-500/10 border-blue-500/30",
    iconColor: "text-blue-600 dark:text-blue-400",
    badge: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
  },
  serious: {
    card: "border-destructive/30 bg-destructive/5 hover:border-destructive hover:shadow-md",
    iconBg: "bg-destructive/15 border-destructive/30",
    iconColor: "text-destructive",
    badge: "bg-destructive/15 text-destructive",
  },
  success: {
    card: "border-emerald-500/30 bg-emerald-500/5 hover:border-emerald-600 hover:shadow-md",
    iconBg: "bg-emerald-500/15 border-emerald-500/30",
    iconColor: "text-emerald-700 dark:text-emerald-400",
    badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
};

const SELECTED_STYLES: Record<string, { card: string; iconBg: string; iconColor: string }> = {
  standard: {
    card: "border-blue-600 bg-blue-500/10 shadow-[0_0_0_3px_rgba(47,111,212,0.15)]",
    iconBg: "bg-blue-600 border-blue-600",
    iconColor: "text-white",
  },
  serious: {
    card: "border-destructive bg-destructive/10 shadow-[0_0_0_3px_rgba(185,28,28,0.12)]",
    iconBg: "bg-destructive border-destructive",
    iconColor: "text-white",
  },
  success: {
    card: "border-emerald-600 bg-emerald-500/10 shadow-[0_0_0_3px_rgba(21,116,79,0.15)]",
    iconBg: "bg-emerald-600 border-emerald-600",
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
          className={`mb-6 flex items-start gap-3 rounded-2xl p-4 border-[1.5px] ${
            alert.type === "warning"
              ? "bg-amber-500/10 border-amber-500/30"
              : "bg-blue-500/10 border-blue-500/30"
          }`}
        >
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              alert.type === "warning" ? "bg-amber-500/15" : "bg-blue-500/15"
            }`}
          >
            <AlertTriangle
              className={`h-5 w-5 ${
                alert.type === "warning"
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-blue-600 dark:text-blue-400"
              }`}
            />
          </div>
          <div>
            <div
              className={`mb-0.5 text-[14px] font-semibold ${
                alert.type === "warning"
                  ? "text-amber-700 dark:text-amber-300"
                  : "text-blue-700 dark:text-blue-300"
              }`}
            >
              {alert.heading}
            </div>
            <p
              className={`text-[13px] leading-[1.65] ${
                alert.type === "warning"
                  ? "text-amber-700/90 dark:text-amber-300/90"
                  : "text-blue-600 dark:text-blue-400"
              }`}
            >
              {alert.body}
            </p>
          </div>
        </div>
      )}

      {/* Intro card */}
      {introCard && (
        <div className="mb-6 rounded-2xl border border-border bg-card p-4">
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
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-200 ${
                  isSelected
                    ? notice.severity === "serious"
                      ? "border-destructive bg-destructive"
                      : "border-blue-600 bg-blue-600"
                    : "border-border bg-transparent"
                }`}
              >
                {isSelected && <div className="h-2 w-2 rounded-full bg-zinc-50" />}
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
                    <span className="rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-destructive">
                      Serious
                    </span>
                  )}
                </div>
                <p className="text-[13px] leading-[1.6] text-muted-foreground">{notice.description}</p>
                {isSelected && notice.cta && (
                  <div
                    className={`mt-2 flex items-center gap-1 text-[12px] font-semibold ${
                      notice.severity === "serious" ? "text-destructive" : "text-blue-600 dark:text-blue-400"
                    }`}
                  >
                    <span>{notice.cta}</span>
                    <ArrowRight className="h-3 w-3" />
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Confirm button */}
      {selected && (
        <div className="animate-in fade-in slide-in-from-bottom-2 mb-6 duration-300">
          {alreadySaved ? (
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-4">
              <CheckCircle className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div>
                <div className="text-[14px] font-semibold text-emerald-700 dark:text-emerald-400">Notice type saved</div>
                <p className="text-[12.5px] text-emerald-700/85 dark:text-emerald-300/85">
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
              className={`flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-[14px] font-semibold text-white transition-all ${
                noticeTypes.find((n) => n.type === selected)?.severity === "serious"
                  ? "bg-red-700 hover:bg-red-800"
                  : noticeTypes.find((n) => n.type === selected)?.severity === "success"
                    ? "bg-emerald-700 hover:bg-emerald-800"
                    : "bg-blue-600 hover:bg-blue-700"
              }`}
              style={{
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
                <div className="mb-0.5 text-[12px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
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
        <div className="flex items-start gap-3 rounded-xl px-4 py-3.5 bg-amber-500/10 border-[1.5px] border-amber-500/30">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <div className="mb-0.5 text-[13px] font-semibold text-amber-700 dark:text-amber-300">
              {deadlineWarning.heading}
            </div>
            <p className="text-[12.5px] leading-[1.65] text-amber-700/90 dark:text-amber-300/90">{deadlineWarning.body}</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default NoticeTriageTool;
