"use client";

import React from "react";
import { Activity, ArrowRight, AlertTriangle } from "lucide-react";

interface MedicalExamGuideToolProps {
  tool: any;
  setMedicalGuideIdx: (idx: number) => void;
  setIsMedicalGuideOpen: (open: boolean) => void;
  guard?: () => boolean;
}

export const MedicalExamGuideTool: React.FC<MedicalExamGuideToolProps> = ({
  tool,
  setMedicalGuideIdx,
  setIsMedicalGuideOpen,
  guard,
}) => {
  return (
    <div className="flex flex-col animate-in fade-in slide-in-from-bottom-2 duration-380 font-sans">
      {/* Header Chips */}
      <div className="flex items-center gap-[7px] flex-wrap mb-8">
        {["Medical Exam", "What to Expect", "Preparation Guide"].map((label, i) => (
          <span
            key={i}
            className={`text-[11px] font-semibold tracking-[0.06em] uppercase px-3 py-1.5 rounded-full border ${
              i === 0
                ? "bg-primary/10 text-primary border-primary/20"
                : i === 1
                  ? "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30"
                  : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
            }`}
          >
            {label}
          </span>
        ))}
      </div>

      {/* Launch Module */}
      <div className="relative bg-[rgb(14,30,56)] rounded-[16px] border border-zinc-50/10 overflow-hidden mb-[16px] shadow-[0_20px_60px_rgba(12,27,51,0.18),0_4px_16px_rgba(12,27,51,0.12)]">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-linear-to-r from-[rgb(47,111,212)] via-[rgb(106,168,240)] to-transparent opacity-70" />
        <div className="p-[30px_32px_26px]">
          <div className="flex items-start gap-4 mb-5">
            <div className="w-11 h-11 rounded-xl bg-zinc-50/10 border border-zinc-50/10 flex items-center justify-center shrink-0 text-zinc-50/80">
              <Activity size={21} strokeWidth={1.6} />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-50/40 mb-1">
                Medical Exam Guide
              </div>
              <h2 className="text-[clamp(18px,2.6vw,22px)] text-zinc-50/90 leading-[1.25]">
                Walkthrough of the medical exam appointment
              </h2>
            </div>
          </div>
          <div className="h-px bg-zinc-50/10 mb-[18px]" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-[22px]">
            {[
              "What to bring to the exam",
              "How the exam typically proceeds",
              "Vaccination and paperwork requirements",
              "Common mistakes to avoid",
            ].map((cue, i) => (
              <div
                key={i}
                className="bg-zinc-50/5 border border-zinc-50/10 rounded-lg p-[10px_12px] flex items-start gap-2"
              >
                <div className="w-[5px] h-[5px] rounded-full bg-[rgb(106,168,240)]/70 shrink-0 mt-[5.5px]" />
                <span className="text-[13px] text-zinc-50/60 leading-[1.4]">{cue}</span>
              </div>
            ))}
          </div>
          <button
            onClick={() => {
              if (guard && !guard()) return;
              setMedicalGuideIdx(0);
              setIsMedicalGuideOpen(true);
            }}
            className="w-full p-4 bg-primary text-primary-foreground rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-primary/90 transition-all shadow-[0_4px_20px_rgba(47,111,212,0.35)] hover:-translate-y-0.5 active:translate-y-0"
          >
            <span>View Medical Exam Guide</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>

      {/* Two-col lists */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-[14px] mb-[16px]">
        {/* What to bring */}
        <div className="bg-card border-[1.5px] border-border rounded-[16px] p-[18px_20px] shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-2 h-2 rounded-full bg-primary" />
            <span className="text-[12px] font-bold tracking-[0.06em] uppercase text-muted-foreground">
              What to bring
            </span>
          </div>
          <div className="flex flex-col gap-[7px]">
            {tool.bring?.map((it: string, i: number) => (
              <div key={i} className="flex items-start gap-2">
                <div className="w-1 h-1 rounded-full bg-primary shrink-0 mt-[7px]" />
                <span className="text-[13px] text-foreground/80 leading-[1.45]">{it}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Common pitfalls */}
        <div className="bg-card border-[1.5px] border-border rounded-[16px] p-[18px_20px] shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-2 h-2 rounded-full bg-destructive" />
            <span className="text-[12px] font-bold tracking-[0.06em] uppercase text-muted-foreground">
              Common pitfalls
            </span>
          </div>
          <div className="flex flex-col gap-[7px]">
            {tool.pitfalls?.map((it: string, i: number) => (
              <div
                key={i}
                className="flex items-start gap-2 p-[7px_10px] bg-destructive/10 rounded-[10px] border border-destructive/20"
              >
                <AlertTriangle size={13} className="text-destructive shrink-0 mt-[1.5px]" />
                <span className="text-[13px] text-destructive leading-[1.45]">{it}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Helpful tips card */}
      <div className="bg-card border-[1.5px] border-border rounded-[16px] p-[18px_20px] mb-[16px] shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
          <span className="text-[12px] font-bold tracking-[0.06em] uppercase text-muted-foreground">
            Helpful tips
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-[7px]">
          {tool.tips?.map((it: string, i: number) => (
            <div key={i} className="flex items-start gap-2">
              <div className="w-1 h-1 rounded-full bg-emerald-600 dark:bg-emerald-400 shrink-0 mt-[7px]" />
              <span className="text-[13px] text-foreground/80 leading-[1.45]">{it}</span>
            </div>
          ))}
        </div>
      </div>

      {tool.disclaimer && (
        <p className="text-[11.5px] text-muted-foreground leading-[1.65] text-center pt-[4px] mt-1">
          {tool.disclaimer}
        </p>
      )}
    </div>
  );
};
