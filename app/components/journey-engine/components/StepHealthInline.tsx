"use client";

/**
 * StepHealthInline — renders step-specific case strength checks inline.
 *
 * Reads from the IR1_STEP_CHECKERS registry. Future visa categories can pass
 * their own registry without changing this component.
 *
 * Renders nothing when no checks apply (clean UI).
 */

import React from "react";
import { AlertTriangle, CircleAlert, Info } from "lucide-react";
import {
  runStepChecks,
  type StepCheckContext,
  type StepChecker,
} from "@/lib/case-strength/step-checkers";

interface StepHealthInlineProps extends StepCheckContext {
  stepKey: string;
  registry?: Record<string, StepChecker>;
  /** Compact mode for side panels */
  compact?: boolean;
}

const LEVEL_STYLE = {
  critical: {
    boxCls: "bg-[#fef2f2] dark:bg-rose-950/35 border-[#fecaca] dark:border-rose-900/50",
    titleCls: "text-[#991b1b] dark:text-rose-200",
    hintCls: "text-[#7f1d1d] dark:text-rose-300",
    Icon: CircleAlert,
    iconCls: "text-[#dc2626] dark:text-rose-400",
  },
  warning: {
    boxCls: "bg-[#fffbeb] dark:bg-amber-950/35 border-[#fde68a] dark:border-amber-800/50",
    titleCls: "text-[#92400e] dark:text-amber-200",
    hintCls: "text-[#78350f] dark:text-amber-300",
    Icon: AlertTriangle,
    iconCls: "text-[#d97706] dark:text-amber-400",
  },
  info: {
    boxCls: "bg-[#eff6ff] dark:bg-blue-950/35 border-[#bfdbfe] dark:border-blue-800/50",
    titleCls: "text-[#1e40af] dark:text-blue-200",
    hintCls: "text-[#1e3a8a] dark:text-blue-300",
    Icon: Info,
    iconCls: "text-[#3b82f6] dark:text-blue-400",
  },
} as const;

export function StepHealthInline({
  stepKey,
  registry,
  compact = false,
  ...ctx
}: StepHealthInlineProps) {
  const results = runStepChecks(stepKey, ctx, registry);
  if (results.length === 0) return null;

  return (
    <div
      className={`flex flex-col gap-2 ${compact ? "" : "max-w-3xl w-full mx-auto px-2 md:px-4 pb-2"}`}
    >
      {results.map((r, i) => {
        const s = LEVEL_STYLE[r.level];
        return (
          <div
            key={i}
            className={`rounded-xl border flex items-start gap-2.5 ${s.boxCls} ${compact ? "px-3 py-2.5" : "px-3.5 py-3"}`}
          >
            <s.Icon size={compact ? 13 : 15} className={`shrink-0 mt-0.5 ${s.iconCls}`} />
            <div className="flex-1 min-w-0">
              <div
                className={`font-semibold leading-snug ${s.titleCls} ${compact ? "text-[11.5px]" : "text-[12.5px]"}`}
              >
                {r.title}
              </div>
              {r.hint && (
                <div
                  className={`leading-relaxed mt-0.5 opacity-90 ${s.hintCls} ${compact ? "text-[10.5px]" : "text-[11.5px]"}`}
                >
                  {r.hint}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
