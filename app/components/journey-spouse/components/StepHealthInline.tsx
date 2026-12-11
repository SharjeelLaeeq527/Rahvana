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
    containerClass: "border-destructive/30 bg-destructive/10",
    titleClass: "text-destructive",
    hintClass: "text-destructive/90",
    Icon: CircleAlert,
    iconClass: "text-destructive",
  },
  warning: {
    containerClass: "border-amber-500/30 bg-amber-500/10",
    titleClass: "text-amber-800 dark:text-amber-300",
    hintClass: "text-amber-900/90 dark:text-amber-200/90",
    Icon: AlertTriangle,
    iconClass: "text-amber-600 dark:text-amber-400",
  },
  info: {
    containerClass: "border-primary/30 bg-primary/10",
    titleClass: "text-primary",
    hintClass: "text-primary/90",
    Icon: Info,
    iconClass: "text-primary",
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
            className={`rounded-xl border flex items-start gap-2.5 ${s.containerClass} ${compact ? "px-3 py-2.5" : "px-3.5 py-3"}`}
          >
            <s.Icon size={compact ? 13 : 15} className={`shrink-0 mt-0.5 ${s.iconClass}`} />
            <div className="flex-1 min-w-0">
              <div
                className={`font-semibold leading-snug ${s.titleClass} ${compact ? "text-[11.5px]" : "text-[12.5px]"}`}
              >
                {r.title}
              </div>
              {r.hint && (
                <div
                  className={`leading-relaxed mt-0.5 ${s.hintClass} ${compact ? "text-[10.5px]" : "text-[11.5px]"}`}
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
