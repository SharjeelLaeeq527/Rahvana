"use client";

import React from "react";
import { Check, Info, Truck } from "lucide-react";
import { JOURNEY_SECTION_X } from "@/app/components/journey-engine/viewSpacing";

interface TrackVisaIssuanceToolProps {
  tool: any;
  state: any;
  actions: any;
  guard?: () => boolean;
}

export const TrackVisaIssuanceTool: React.FC<TrackVisaIssuanceToolProps> = ({
  tool,
  state,
  actions,
  guard,
}) => {
  return (
    <div className="flex flex-col animate-in fade-in slide-in-from-bottom-2 duration-300 w-full">
      {tool.congratulations && (
        <div className="bg-emerald-500/10 border-[1.5px] border-emerald-500/30 rounded-[16px] p-[24px] shadow-[0_4px_24px_rgba(21,116,79,0.08)] mb-4">
          <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-300 mb-2">
            {tool.congratulations.eyebrow}
          </div>
          <h2 className="text-[20px] sm:text-[24px] font-bold text-foreground leading-tight mb-3">
            {tool.congratulations.title}
          </h2>
          <p className="text-[14px] text-emerald-800/90 dark:text-emerald-200/90 leading-relaxed">
            {tool.congratulations.body}
          </p>
        </div>
      )}

      {tool.launch_module && (
        <div className="relative bg-[rgb(14,30,56)] rounded-[16px] border border-zinc-50/10 overflow-hidden mb-4 shadow-[0_20px_60px_rgba(12,27,51,0.18)] p-6 sm:p-8">
          <div className="absolute top-0 left-0 right-0 h-[2.5px] bg-linear-to-r from-[rgb(21,116,79)] via-[rgb(106,168,240)] to-transparent opacity-80" />
          <div className="flex flex-col items-center text-center">
            <div className="w-[48px] h-[48px] rounded-full bg-zinc-50/5 border border-zinc-50/10 flex items-center justify-center shrink-0 mb-4">
              <Truck className="text-zinc-50/75" size={24} />
            </div>
            <button
              onClick={() => {
                if (guard && !guard()) return;
                window.open(tool.launch_module.url, "_blank");
              }}
              className={`w-full sm:w-auto ${JOURNEY_SECTION_X} py-4 bg-primary text-primary-foreground rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-primary/90 transition-all shadow-[0_4px_20px_rgba(47,111,212,0.35)] hover:-translate-y-0.5 active:translate-y-0`}
            >
              <span>{tool.launch_module.button_label}</span>
              <Truck size={18} />
            </button>
          </div>
        </div>
      )}

      {tool.checklist && (
        <div className="bg-card border-[1.5px] border-border rounded-[16px] p-[20px] shadow-[0_4px_24px_rgba(12,27,51,0.08)] mb-4">
          <div className="text-[13px] font-bold uppercase tracking-wider text-muted-foreground mb-4">
            Next steps checklist
          </div>
          <div className="flex flex-col gap-3">
            {tool.checklist.map((item: string, i: number) => (
              <div key={i} className="flex items-start gap-3">
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-[7px] shrink-0" />
                <span className="text-[13.5px] text-foreground/80 leading-relaxed">{item}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tool.info_sections && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          {tool.info_sections.map((section: any, idx: number) => (
            <div
              key={idx}
              className="bg-card border-[1.5px] border-border rounded-[16px] p-5 shadow-[0_4px_20px_rgba(12,27,51,0.06)]"
            >
              <div className="flex items-center gap-2.5 mb-4">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                    section.type === "sky"
                      ? "bg-primary/10 border-primary/20"
                      : "bg-teal-500/10 border-teal-500/30"
                  }`}
                >
                  {section.icon === "info" ? (
                    <Info size={16} className="text-primary" strokeWidth={2} />
                  ) : (
                    <Check size={16} className="text-teal-700 dark:text-teal-300" strokeWidth={2.5} />
                  )}
                </div>
                <div className="text-[14px] font-bold text-foreground">{section.title}</div>
              </div>
              <div className="flex flex-col gap-2.5">
                {section.items.map((item: string, i: number) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="w-1 h-1 rounded-full bg-border mt-[7.5px] shrink-0" />
                    <span className="text-[13px] text-foreground/80 leading-relaxed">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
