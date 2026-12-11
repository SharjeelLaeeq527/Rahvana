"use client";

import { JOURNEY_STEP_SHELL } from "@/app/components/journey-engine/viewSpacing";
import React, { useState } from "react";
import { Search, Clock, Scale, BellRing, Save, ExternalLink, ClipboardList, AlertTriangle } from "lucide-react";
import { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";

interface AwaitingReviewStepProps {
  data: any;
  state?: WizardState;
  actions?: {
    updateMetadata: (data: Record<string, unknown>) => void;
  };
}

export const AwaitingReviewStep: React.FC<AwaitingReviewStepProps> = ({ data }) => {
  return (
    <div className="flex flex-col items-center w-full min-h-screen">
      <style jsx global>{`
        @keyframes pulse-custom {
          0%,
          100% {
            opacity: 0.4;
            transform: scale(0.9);
          }
          50% {
            opacity: 1;
            transform: scale(1.15);
          }
        }
        .animate-pulse-custom {
          animation: pulse-custom 2.2s ease-in-out infinite;
        }
        .animate-pulse-delayed {
          animation: pulse-custom 2.2s ease-in-out infinite;
          animation-delay: 0.2s;
        }
      `}</style>

      {/* Page Shell */}
      <div className={`mx-auto ${JOURNEY_STEP_SHELL}`}>
        {/* Eyebrow */}
        {/* {data.eyebrow && (
          <div className="flex items-center gap-[8px] mb-[6px] animate-in fade-in slide-in-from-top-2 duration-300">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              {data.eyebrow.chapter}
            </span>
            <span className="text-[11px] text-border">›</span>
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary">
              {data.eyebrow.step}
            </span>
          </div>
        )} */}

        <h1 className="text-[clamp(26px,4vw,34px)] font-black text-foreground leading-[1.2] mb-[10px] animate-in fade-in slide-in-from-top-2 duration-300 delay-[40ms]">
          {data.title}
        </h1>

        <p className="text-muted-foreground text-[15px] leading-[1.7] mb-3.5 sm:mb-[22px] max-w-[500px] animate-in fade-in slide-in-from-top-2 duration-300 delay-[80ms]">
          {data.description}
        </p>

        <div className="flex flex-wrap gap-[7px] mb-3.5 sm:mb-[32px] animate-in fade-in slide-in-from-top-2 duration-300 delay-120">
          {data.chips.map((chip: any, i: number) => (
            <span
              key={i}
              className={`text-[11px] font-semibold uppercase tracking-[0.06em] px-[12px] py-[5px] rounded-full border whitespace-nowrap ${
                chip.type === "nvc"
                  ? "bg-[var(--rv-ch2-chip-bg)] text-[var(--rv-ch2-chip-text)] border-[var(--rv-ch2-chip-border)]"
                  : chip.type === "status"
                    ? "bg-[var(--rv-ch3-chip-bg)] text-[var(--rv-ch3-chip-text)] border-[var(--rv-ch3-chip-border)]"
                    : "bg-teal-500/10 text-teal-700 dark:text-teal-400 border-teal-500/30"
              }`}
            >
              {chip.label}
            </span>
          ))}
        </div>

        {/* Status Card (Navy) */}
        <div className="relative bg-[var(--rv-ch2-module-bg)] rounded-[16px] p-[24px_26px] mb-[16px] overflow-hidden shadow-[0_20px_60px_rgba(12,27,51,0.18),0_4px_16px_rgba(12,27,51,0.12)] animate-in fade-in slide-in-from-top-2 duration-300 delay-[160ms]">
          {/* Top Accent Stripe */}
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-linear-to-r from-[var(--rv-blue)] via-[var(--rv-launch-blue)] to-transparent opacity-80" />

          <div className="text-[10px] font-[700] uppercase tracking-[0.12em] text-white/40 mb-[8px]">
            {data.statusCard.label}
          </div>

          <h2 className="text-[20px] text-white/92 leading-tight mb-[16px] flex items-center gap-[8px]">
            <span className="w-[7px] h-[7px] rounded-full bg-[var(--rv-ch2-accent)] animate-pulse-custom shrink-0" />
            {data.statusCard.heading}
          </h2>

          <div className="grid grid-cols-2 min-[480px]:grid-cols-3 gap-[12px]">
            {data.statusCard.grid.map((item: any, i: number) => (
              <div key={i} className="flex flex-col gap-[3px]">
                <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-white/38">
                  {item.label}
                </div>
                <div className="text-[13px] font-semibold text-white/88">{item.value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Info Card: What NVC is reviewing */}
        <div className="bg-card border-[1.5px] border-border rounded-[16px] p-[20px_22px] mb-[14px] shadow-sm animate-in fade-in slide-in-from-top-2 duration-300 delay-[200ms]">
          <div className="flex items-center gap-[10px] mb-[14px]">
            <div className="w-[36px] h-[36px] rounded-[9px] bg-blue-500/10 border border-blue-500/30 flex items-center justify-center shrink-0">
              <Search size={17} className="text-blue-600 dark:text-blue-400" strokeWidth={1.7} />
            </div>
            <h3 className="text-[14px] font-semibold text-foreground">{data.reviewItems.title}</h3>
          </div>
          <div className="flex flex-col gap-[7px]">
            {data.reviewItems.items.map((item: any, i: number) => (
              <div
                key={i}
                className="flex items-start gap-[9px] text-[13px] text-muted-foreground leading-[1.5]"
              >
                <div className="w-[4px] h-[4px] rounded-full bg-primary/40 mt-[5px] shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Two-Column Section */}
        <div className="grid grid-cols-1 min-[520px]:grid-cols-2 gap-[14px] mb-[14px] animate-in fade-in slide-in-from-top-2 duration-300 delay-[240ms]">
          {/* While You Wait */}
          <div className="bg-card border-[1.5px] border-border rounded-[16px] p-[20px_22px] shadow-sm">
            <div className="flex items-center gap-[10px] mb-[14px]">
              <div className="w-[36px] h-[36px] rounded-[9px] bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <Clock size={17} className="text-emerald-700 dark:text-emerald-400" strokeWidth={1.7} />
              </div>
              <h3 className="text-[14px] font-semibold text-foreground">
                {data.whileYouWait.title}
              </h3>
            </div>
            <div className="flex flex-col gap-[7px]">
              {data.whileYouWait.items.map((item: any, i: number) => (
                <div
                  key={i}
                  className="flex items-start gap-[9px] text-[13px] text-muted-foreground leading-[1.5]"
                >
                  <div className="w-[4px] h-[4px] rounded-full bg-primary/40 mt-[5px] shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Timeline */}
          <div className="bg-card border-[1.5px] border-border rounded-[16px] p-[20px_22px] shadow-sm">
            <div className="flex items-center gap-[10px] mb-[14px]">
              <div className="w-[36px] h-[36px] rounded-[9px] bg-blue-500/10 border border-blue-500/30 flex items-center justify-center shrink-0">
                <Scale size={17} className="text-blue-600 dark:text-blue-400" strokeWidth={1.7} />
              </div>
              <h3 className="text-[14px] font-semibold text-foreground">{data.timeline.title}</h3>
            </div>
            <div className="flex flex-col gap-0 relative pl-[18px]">
              {/* Vertical Line */}
              <div className="absolute left-[6px] top-[10px] bottom-[10px] w-[2px] bg-border rounded-[2px]" />

              <div className="flex flex-col gap-[10px]">
                {data.timeline.steps.map((step: any, i: number) => (
                  <div key={i} className="flex items-center gap-[8px]">
                    {step.status === "completed" ? (
                      <div className="w-[12px] h-[12px] rounded-full bg-emerald-600 shrink-0 z-10 ml-[-6px]" />
                    ) : step.status === "current" ? (
                      <div className="w-[12px] h-[12px] rounded-full border-2 border-blue-600 bg-card shrink-0 z-10 ml-[-6px] animate-pulse-custom" />
                    ) : (
                      <div className="w-[12px] h-[12px] rounded-full bg-border shrink-0 z-10 ml-[-6px]" />
                    )}
                    <span
                      className={`text-[12px] ${
                        step.status === "completed"
                          ? "text-emerald-700 dark:text-emerald-400 font-semibold"
                          : step.status === "current"
                            ? "text-blue-600 dark:text-blue-400 font-semibold"
                            : "text-muted-foreground"
                      }`}
                    >
                      {step.label}
                      {step.status === "current" ? " ← you are here" : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Alert Card: Corrections */}
        <div className="bg-amber-500/10 border-[1.5px] border-amber-500/30 rounded-[16px] p-[18px_20px] mb-[16px] animate-in fade-in slide-in-from-top-2 duration-300 delay-[280ms]">
          <div className="flex items-center gap-[9px] mb-[10px]">
            <ClipboardList className="w-[18px] h-[18px] text-amber-700 dark:text-amber-400 shrink-0" />
            <h3 className="text-[14px] font-semibold text-amber-700 dark:text-amber-300">
              {data.correctionsAlert.title}
            </h3>
          </div>
          <div className="flex flex-col gap-[7px]">
            {data.correctionsAlert.items.map((item: any, i: number) => (
              <div
                key={i}
                className="flex items-start gap-[8px] text-[13px] text-amber-700/90 dark:text-amber-300/90 leading-[1.5]"
              >
                <div className="w-[4px] h-[4px] rounded-full bg-amber-600 dark:bg-amber-400 mt-[5px] shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Corrections Note */}
        {data.correctionsNote && (
          <div className="flex items-start gap-[9px] bg-amber-500/10 border border-amber-500/30 rounded-[12px] p-[12px_14px] mb-[12px] animate-in fade-in slide-in-from-top-2 duration-300 delay-[300ms]">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="text-[12px] text-amber-700 dark:text-amber-300 leading-[1.6]">{data.correctionsNote}</p>
          </div>
        )}

        {/* Disclaimer */}
        <p className="text-[11.5px] text-muted-foreground leading-[1.65] text-center pt-[4px] mt-[8px] animate-in fade-in slide-in-from-top-2 duration-300 delay-[320ms]">
          {data.disclaimer}
        </p>
      </div>
    </div>
  );
};
