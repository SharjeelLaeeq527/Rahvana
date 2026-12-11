/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { JOURNEY_STEP_SHELL } from "@/app/components/journey-engine/viewSpacing";
import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle,
  XCircle,
  Info,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Bell,
  FileText,
  ArrowRight,
  Scale,
} from "lucide-react";

// ─── Chip colour map ────────────────────────────────────────────────────────────
const CHIP_STYLE: Record<string, string> = {
  role: "border-[var(--rv-ch3-chip-border)] bg-[var(--rv-ch3-chip-bg)] text-[var(--rv-ch3-chip-text)]",
  urgent: "border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-400",
  deadline: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  serious: "border-destructive/30 bg-destructive/10 text-destructive",
  track: "border-[var(--rv-ch1-chip-border)] bg-[var(--rv-ch1-chip-bg)] text-[var(--rv-ch1-chip-text)]",
  status: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
};

// ─── Alert banner ────────────────────────────────────────────────────────────────
const AlertBanner: React.FC<{ alert: any }> = ({ alert }) => {
  const isSerious = alert.type === "serious";
  return (
    <div
      className={`mb-6 flex items-start gap-3 rounded-2xl p-4 md:p-5 border-[1.5px] ${
        isSerious ? "bg-destructive/10 border-destructive/30" : "bg-blue-500/10 border-blue-500/30"
      }`}
    >
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
          isSerious ? "bg-destructive/15" : "bg-blue-500/15"
        }`}
      >
        {isSerious ? (
          <AlertTriangle className="h-5 w-5 text-destructive" />
        ) : (
          <Info className="h-5 w-5 text-blue-600 dark:text-blue-400" />
        )}
      </div>
      <div>
        <div
          className={`mb-0.5 text-[14px] font-semibold ${
            isSerious ? "text-destructive" : "text-blue-700 dark:text-blue-300"
          }`}
        >
          {alert.heading}
        </div>
        <div
          className={`text-[13px] leading-[1.65] ${
            isSerious ? "text-destructive/90" : "text-blue-600 dark:text-blue-400"
          }`}
        >
          {alert.body}
        </div>
      </div>
    </div>
  );
};

// ─── Warning stripe ──────────────────────────────────────────────────────────────
const WarningBanner: React.FC<{ text: string }> = ({ text }) => (
  <div className="mb-6 flex items-start gap-3 rounded-xl px-4 py-3.5 bg-amber-500/10 border-[1.5px] border-amber-500/30">
    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
    <p className="text-[13px] leading-[1.65] text-amber-700 dark:text-amber-300">
      {text}
    </p>
  </div>
);

// ─── Numbered guide steps ────────────────────────────────────────────────────────
const GuideSteps: React.FC<{ steps: any[] }> = ({ steps }) => {
  const [expanded, setExpanded] = useState<Record<number, boolean>>(() => {
    const init: Record<number, boolean> = {};
    steps.forEach((_, i) => { init[i] = i === 0; });
    return init;
  });

  return (
    <div className="mb-8">
      <h2 className="mb-4 text-[20px] font-semibold text-foreground md:text-[22px]">
        Step-By-Step Guide
      </h2>
      <div className="flex flex-col gap-3">
        {steps.map((step: any, i: number) => {
          const open = expanded[i] ?? false;
          return (
            <div
              key={i}
              className={`overflow-hidden rounded-2xl border transition-all ${
                open ? "border-[var(--rv-ch1)] bg-[var(--rv-ch1-module-bg)]" : "border-border bg-card"
              }`}
            >
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
                onClick={() => setExpanded((prev) => ({ ...prev, [i]: !open }))}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${
                      open
                        ? "bg-[var(--rv-ch1)] text-white"
                        : "bg-[var(--rv-ch3-chip-bg)] text-[var(--rv-ch3-chip-text)]"
                    }`}
                  >
                    {i + 1}
                  </div>
                  <span
                    className={`text-[14px] font-semibold ${open ? "text-white" : "text-foreground"}`}
                  >
                    {step.title}
                  </span>
                </div>
                {open ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-white/60" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
              </button>
              {open && (
                <div className="px-5 pb-5">
                  <p className="mb-3 text-[13.5px] leading-[1.7] text-white/80">{step.text}</p>
                  {step.note && (
                    <div
                      className="rounded-xl px-4 py-3 text-[12.5px] leading-[1.6]"
                      style={{
                        background: "rgba(255,255,255,0.08)",
                        border: "1px solid rgba(255,255,255,0.12)",
                        color: "rgba(255,255,255,0.65)",
                      }}
                    >
                      <span className="font-semibold text-white/80">Note: </span>
                      {step.note}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ─── Expandable evidence categories (RFE) ────────────────────────────────────────
const EvidenceCategories: React.FC<{ data: any }> = ({ data }) => {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="mb-8">
      <h2 className="mb-1 text-[20px] font-semibold text-foreground md:text-[22px]">
        {data.title}
      </h2>
      {data.subtitle && (
        <p className="mb-4 text-[13px] leading-[1.65] text-muted-foreground">{data.subtitle}</p>
      )}
      <div className="flex flex-col gap-2">
        {data.categories.map((cat: any) => {
          const isOpen = open === cat.id;
          return (
            <div
              key={cat.id}
              className={`overflow-hidden rounded-2xl border bg-card transition-all ${
                isOpen ? "border-[var(--rv-ch1)]" : "border-border"
              }`}
            >
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left"
                onClick={() => setOpen(isOpen ? null : cat.id)}
              >
                <span className="text-[14px] font-semibold text-foreground">{cat.label}</span>
                {isOpen ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
              </button>
              {isOpen && (
                <div className="px-4 pb-4">
                  <p className="mb-3 text-[13px] leading-[1.65] text-muted-foreground">
                    {cat.description}
                  </p>
                  {cat.evidence_examples && (
                    <div className="mb-3">
                      <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                        Evidence examples
                      </div>
                      <div className="flex flex-col gap-1.5">
                        {cat.evidence_examples.map((ex: string, i: number) => (
                          <div key={i} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--rv-ch1)]" />
                            <span className="text-[13px] text-foreground/85">{ex}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {cat.important_note && (
                    <div className="rounded-xl px-3 py-2.5 text-[12.5px] leading-[1.6] bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300">
                      <span className="font-semibold">Important: </span>
                      {cat.important_note}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ─── NOID vs RFE comparison ──────────────────────────────────────────────────────
const NoidVsRfe: React.FC<{ data: any }> = ({ data }) => (
  <div className="mb-8">
    <h2 className="mb-4 text-[20px] font-semibold text-foreground md:text-[22px]">
      {data.title}
    </h2>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="rounded-2xl p-4 bg-blue-500/10 border-[1.5px] border-blue-500/30">
        <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
          {data.rfe.label}
        </div>
        <p className="text-[14px] leading-[1.65] text-foreground/85">{data.rfe.description}</p>
      </div>
      <div className="rounded-2xl p-4 bg-destructive/10 border-[1.5px] border-destructive/30">
        <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-destructive">
          {data.noid.label}
        </div>
        <p className="text-[14px] leading-[1.65] text-foreground/85">{data.noid.description}</p>
      </div>
    </div>
  </div>
);

// ─── Denial options ──────────────────────────────────────────────────────────────
const DenialOptions: React.FC<{ data: any }> = ({ data }) => {
  const icons: Record<string, React.ReactNode> = {
    appeal: <Scale className="h-5 w-5 text-[var(--rv-ch1-accent)]" />,
    motion_reopen: <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400" />,
    motion_reconsider: <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400" />,
    new_petition: <ArrowRight className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />,
  };
  return (
    <div className="mb-8">
      <h2 className="mb-1 text-[20px] font-semibold text-foreground md:text-[22px]">
        {data.title}
      </h2>
      {data.subtitle && (
        <p className="mb-4 text-[13px] leading-[1.65] text-muted-foreground">{data.subtitle}</p>
      )}
      <div className="flex flex-col gap-3">
        {data.options.map((opt: any) => (
          <div
            key={opt.id}
            className="rounded-2xl border border-border bg-card p-4 md:p-5"
          >
            <div className="mb-2 flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border bg-[var(--rv-ch1-chip-bg)] border-[var(--rv-ch1-chip-border)]">
                {icons[opt.id] ?? <FileText className="h-5 w-5 text-[var(--rv-ch1-accent)]" />}
              </div>
              <div className="flex-1">
                <div className="mb-1 text-[14px] font-semibold text-foreground">{opt.label}</div>
                <p className="mb-2 text-[13px] leading-[1.65] text-muted-foreground">
                  {opt.description}
                </p>
                {opt.important && (
                  <div className="rounded-xl px-3 py-2.5 text-[12.5px] leading-[1.6] bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300">
                    <span className="font-semibold">Important: </span>
                    {opt.important}
                  </div>
                )}
                {opt.url && (
                  <a
                    href={opt.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 flex items-center gap-1 text-[12px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Official form link <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ─── Outcomes panel ──────────────────────────────────────────────────────────────
const OutcomesPanel: React.FC<{ data: any }> = ({ data }) => {
  const iconMap: Record<string, React.ReactNode> = {
    approved: <CheckCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />,
    denied: <XCircle className="h-5 w-5 text-destructive" />,
    notice: <Bell className="h-5 w-5 text-amber-600 dark:text-amber-400" />,
  };
  const cardToneMap: Record<string, string> = {
    approved: "bg-emerald-500/10 border-emerald-500/30",
    denied: "bg-destructive/10 border-destructive/30",
    notice: "bg-amber-500/10 border-amber-500/30",
  };
  return (
    <div className="mb-8">
      <h2 className="mb-1 text-[20px] font-semibold text-foreground md:text-[22px]">
        {data.heading}
      </h2>
      {data.body && (
        <p className="mb-4 text-[13px] leading-[1.65] text-muted-foreground">{data.body}</p>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {data.outcomes.map((outcome: any) => (
          <div
            key={outcome.label}
            className={`flex items-start gap-3 rounded-2xl border p-4 ${cardToneMap[outcome.icon] ?? "bg-card border-border"}`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-card">
              {iconMap[outcome.icon] ?? <Info className="h-5 w-5 text-primary" />}
            </div>
            <div>
              <div className="mb-0.5 text-[14px] font-semibold text-foreground">
                {outcome.label}
              </div>
              <p className="text-[13px] leading-[1.65] text-muted-foreground">{outcome.description}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ─── Attorney recommendation card ────────────────────────────────────────────────
const AttorneyCard: React.FC<{ data: any }> = ({ data }) => (
  <div className="mb-8 flex items-start gap-4 rounded-2xl border-[1.5px] border-orange-500/30 bg-orange-500/10 p-4 md:p-5">
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-orange-500/30 bg-orange-500/15">
      <Scale className="h-5 w-5 text-orange-600 dark:text-orange-400" />
    </div>
    <div>
      <div className="mb-1 text-[14px] font-semibold text-orange-700 dark:text-orange-300">
        {data.heading}
      </div>
      <p className="text-[13px] leading-[1.65] text-orange-700/90 dark:text-orange-300/90">
        {data.body}
      </p>
    </div>
  </div>
);

// ─── AwaitingDecisionTool (step_1_23, type: "awaiting_decision") ─────────────────
export const AwaitingDecisionTool: React.FC<{ tool: any }> = ({ tool }) => (
  <div className="flex min-h-full w-full flex-col items-center">
    <div className={JOURNEY_STEP_SHELL}>
      {tool.status_card && (
        <div
          className="mb-6 overflow-hidden rounded-2xl border-[1.5px]"
          style={{ background: "var(--rv-ch1-module-bg)", borderColor: "var(--rv-ch1)" }}
        >
          <div
            className="h-[2px] w-full opacity-80"
            style={{
              background:
                "linear-gradient(90deg, var(--rv-ch1), var(--rv-ch1-module-bg), transparent)",
            }}
          />
          <div className="p-5 md:p-8">
            <div
              className="mb-1 text-[11px] font-bold uppercase tracking-widest"
              style={{ color: "var(--rv-ch1)" }}
            >
              Status
            </div>
            <h2 className="mb-2 text-[20px] font-semibold text-white md:text-[22px]">
              {tool.status_card.heading}
            </h2>
            <p className="text-[13.5px] leading-[1.7] text-white/75">{tool.status_card.body}</p>
            <span
              className="mt-3 inline-block rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
              style={{ background: "rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.6)" }}
            >
              {tool.status_card.badge}
            </span>
          </div>
        </div>
      )}

      {tool.possible_outcomes && (
        <OutcomesPanel
          data={{
            heading: "Possible outcomes",
            body: "USCIS will review your response and issue one of the following:",
            outcomes: tool.possible_outcomes,
          }}
        />
      )}

      {tool.monitoring_tips && (
        <div className="mb-8">
          <h2 className="mb-3 text-[18px] font-semibold text-foreground">While you wait</h2>
          <div className="flex flex-col gap-2">
            {tool.monitoring_tips.map((tip: string, i: number) => (
              <div
                key={i}
                className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--rv-ch1)]" />
                <p className="text-[13px] leading-[1.65] text-muted-foreground">{tip}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tool.footer_note && (
        <p className="text-center text-[11.5px] text-muted-foreground">{tool.footer_note}</p>
      )}
    </div>
  </div>
);

// ─── Main GuideStepRenderer ──────────────────────────────────────────────────────
interface GuideStepRendererProps {
  guideData: any;
  stepName: string;
  stepDescription?: string;
  actions?: any;
  state?: any;
}

export const GuideStepRenderer: React.FC<GuideStepRendererProps> = ({
  guideData,
  stepName,
  stepDescription,
}) => {
  if (!guideData) return null;
  const chips: any[] = guideData.chips ?? [];

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 flex min-h-full w-full flex-col items-center duration-500">
      <div className={JOURNEY_STEP_SHELL}>
        <h1 className="mb-1 text-[clamp(26px,4vw,34px)] font-bold leading-[1.15] tracking-tight text-foreground">
          {guideData.title || stepName}
        </h1>
        {(guideData.subtitle || stepDescription) && (
          <p className="mb-4 max-w-[620px] text-[15px] leading-[1.72] text-muted-foreground">
            {guideData.subtitle || stepDescription}
          </p>
        )}

        {chips.length > 0 && (
          <div className="mb-5 flex flex-wrap gap-2">
            {chips.map((chip: any, i: number) => (
              <span
                key={i}
                className={`rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wider ${CHIP_STYLE[chip.type] ?? "border-border bg-muted/40 text-muted-foreground"}`}
              >
                {chip.label}
              </span>
            ))}
          </div>
        )}

        {guideData.alert && <AlertBanner alert={guideData.alert} />}
        {guideData.warning_banner && <WarningBanner text={guideData.warning_banner.text} />}
        {guideData.noid_vs_rfe && <NoidVsRfe data={guideData.noid_vs_rfe} />}
        {guideData.common_rfe_reasons && (
          <EvidenceCategories data={guideData.common_rfe_reasons} />
        )}
        {guideData.denial_options && <DenialOptions data={guideData.denial_options} />}
        {guideData.guide_steps && guideData.guide_steps.length > 0 && (
          <GuideSteps steps={guideData.guide_steps} />
        )}
        {guideData.after_submission && <OutcomesPanel data={guideData.after_submission} />}
        {guideData.after_noid_response && <OutcomesPanel data={guideData.after_noid_response} />}
        {guideData.attorney_recommendation && (
          <AttorneyCard data={guideData.attorney_recommendation} />
        )}
        {guideData.disclaimer && (
          <p className="mt-2 text-center text-[11.5px] leading-[1.65] text-muted-foreground">
            {guideData.disclaimer}
          </p>
        )}
      </div>
    </div>
  );
};

export default GuideStepRenderer;
