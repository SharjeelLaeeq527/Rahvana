"use client";


/**
 * Chapter1HealthPanel — side panel showing the current step's case-strength checks.
 *
 * Uses the reusable FloatingSidePanel wrapper which:
 *   - Positions fixed on the right at xl+
 *   - Fades out when footer enters viewport (no overlap)
 *
 * Each step shows only its OWN checks — no info from other steps.
 * Scalability: swap `checkerRegistry` for new visa categories — UI untouched.
 */

import React, { useState } from "react";
import { ChevronDown, ListChecks } from "lucide-react";
import type { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";
import type { UploadedDocument } from "@/lib/document-vault/types";
import { FloatingSidePanel } from "./FloatingSidePanel";
import { StepHealthInline } from "./StepHealthInline";
import { runStepChecks, type StepChecker } from "@/lib/case-strength/step-checkers";

interface Chapter1HealthPanelProps {
  currentStep: any;
  chapters: any[];
  state: WizardState;
  uploadedDocuments: UploadedDocument[];
  checkerRegistry?: Record<string, StepChecker>;
}

export function Chapter1HealthPanel({
  currentStep,
  state,
  uploadedDocuments,
  checkerRegistry,
}: Chapter1HealthPanelProps) {
  const sId = currentStep?.step_key || currentStep?.id || "";
  const isCsaChapter =
    sId.startsWith("step_1_") || sId.startsWith("step_2_") || sId.startsWith("step_3_");
  const [open, setOpen] = useState(true);

  if (!isCsaChapter) return null;

  const eligibilityAnswers =
    (state.answers?.["eligibility-suite"] as any) ??
    (state.metadata?.["questAnswers_eligibility-suite"] as any);

  const checks = runStepChecks(
    sId,
    { state, uploadedDocuments, eligibilityAnswers, step: currentStep },
    checkerRegistry
  );

  if (checks.length === 0) return null;

  const hasCritical = checks.some((c) => c.level === "critical");
  const hasWarning = checks.some((c) => c.level === "warning");
  const iconBoxClass = hasCritical
    ? "border-destructive/30 bg-destructive/10 text-destructive"
    : hasWarning
      ? "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
      : "border-primary/30 bg-primary/10 text-primary";

  return (
    <FloatingSidePanel>
      <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
        <button
          onClick={() => setOpen((v) => !v)}
          className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/50 transition-colors"
        >
          <div
            className={`w-9 h-9 rounded-xl border-[1.5px] flex items-center justify-center shrink-0 ${iconBoxClass}`}
          >
            <ListChecks size={16} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              This Step
            </div>
            <div className="text-[13px] font-extrabold text-foreground mt-0.5">
              {checks.length} thing{checks.length === 1 ? "" : "s"} to check
            </div>
          </div>
          <ChevronDown
            size={14}
            className="text-muted-foreground shrink-0 transition-transform"
            style={{ transform: open ? "rotate(180deg)" : "rotate(0)" }}
          />
        </button>
        {open && (
          <div className="border-t border-border p-3 bg-muted/30">
            <StepHealthInline
              stepKey={sId}
              state={state}
              uploadedDocuments={uploadedDocuments}
              eligibilityAnswers={eligibilityAnswers}
              step={currentStep}
              registry={checkerRegistry}
              compact={true}
            />
          </div>
        )}
      </div>
    </FloatingSidePanel>
  );
}
