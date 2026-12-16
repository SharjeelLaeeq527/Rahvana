"use client";

import { JOURNEY_VIEW_TOP } from "@/app/components/journey-engine/viewSpacing";
import React, { useMemo, useState } from "react";
import { ChevronRight, ChevronDown, AlertTriangle, Lock } from "lucide-react";
import { RoadmapDataV3 } from "./types";
import { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";
import { getActiveStepsForStage, getStageProgress } from "./journeyHelpers";
import { useJourneyPlan } from "@/app/context/useJourneyPlan";
import { UpgradeModal } from "@/app/components/entitlements/UpgradeModal";
import { getStepLockStatus, getModalFeatureForTier } from "@/lib/entitlements/hardLockRules";
import { isPerApplicantStep } from "@/lib/journey/applicantScope";
import {
  getApplicantAvatarPalette,
  getApplicantInitials,
  getApplicantsForStep,
  getApplicantsMissingDobForStep,
  getStepApplicantProgress,
} from "@/lib/journey/applicantHelpers";
import { stepKeyOf, type OrderedStepLike } from "@/lib/journey/stepOrderRule";
import type { JourneyApplicant } from "@/types/applicant";

/** Up to three overlapping initials of the people a per-person step is for. */
function PeopleInitials({ people, onDark }: { people: JourneyApplicant[]; onDark?: boolean }) {
  const shown = people.slice(0, 3);
  return (
    <span className="flex -space-x-1.5" aria-hidden="true">
      {shown.map((p, i) => (
        <span
          key={p.id}
          className={`flex h-5 w-5 items-center justify-center rounded-full border text-[8.5px] font-extrabold ${
            onDark ? "border-white/60" : "border-background"
          } ${
            p.status === "joining_later"
              ? "border-dashed bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
              : getApplicantAvatarPalette(i).light
          }`}
        >
          {getApplicantInitials(p.fullName, p.relation)}
        </span>
      ))}
      {people.length > shown.length && (
        <span className="flex h-5 w-5 items-center justify-center rounded-full border border-background bg-muted text-[8.5px] font-extrabold text-muted-foreground">
          +{people.length - shown.length}
        </span>
      )}
    </span>
  );
}
import { ApplicantSubtaskList } from "./ApplicantSubtaskList";
import { useActiveApplicantsSafe } from "./useApplicantScopedWizard";
// import Image from "next/image";

interface ChapterViewProps {
  data: RoadmapDataV3;
  chapterIdx: number;
  state: WizardState;
  onBack: () => void;
  onSelectStep: (chapterIdx: number, stepIdx: number, applicantId?: string | null) => void;
}

export function ChapterView({ data, chapterIdx, state, onBack, onSelectStep }: ChapterViewProps) {
  const plan = useJourneyPlan(state);
  const effectiveTier = plan.tier;
  // F-4: principal + derivatives of the active sibling (empty for other categories)
  const activeApplicants = useActiveApplicantsSafe(state.metadata);
  const [upgradeModalFeature, setUpgradeModalFeature] = useState<string | null>(null);
  const [expandedApplicantStepIds, setExpandedApplicantStepIds] = useState<Set<string>>(new Set());

  const toggleApplicantAccordion = (e: React.MouseEvent, stepId: string) => {
    e.stopPropagation();
    setExpandedApplicantStepIds((prev) => {
      const next = new Set(prev);
      if (next.has(stepId)) {
        next.delete(stepId);
      } else {
        next.add(stepId);
      }
      return next;
    });
  };

  const chapters = data.chapters;
  const chapter = chapters[chapterIdx];

  const filingMethod = state.metadata?.filingMethod || state.filingType;

  const activeSteps = useMemo(
    () => getActiveStepsForStage(data, chapterIdx, state.metadata, state.filingType),
    [data, chapterIdx, state.metadata, state.filingType]
  );

  const stepMeta = (step: (typeof activeSteps)[number]) => {
    const idx = activeSteps.indexOf(step);
    const isCompleted = state.completedSteps.has(stepKeyOf(step as OrderedStepLike));
    // Current = first open step, with every earlier step complete
    const isCurrent =
      !isCompleted &&
      activeSteps
        .slice(0, Math.max(idx, 0))
        .every((s) => state.completedSteps.has(stepKeyOf(s as OrderedStepLike)));
    return { isCurrent, lockIdx: idx, displayNum: idx + 1 };
  };

  const prog = useMemo(() => getStageProgress(data, chapterIdx, state), [data, chapterIdx, state]);

  const isDone = prog.pct === 100;
  const isInProgress = prog.pct > 0 && prog.pct < 100;

  const isChapter1 = chapterIdx === 0;

  const isChapter2 = chapterIdx === 1;
  const isChapter3 = chapterIdx === 2;

  // Determine if a step is selected (for substep background)
  const isChapter1Step =
    isChapter1 && typeof state.currentStep === "number" && state.currentStep >= 0;
  const isChapter2Step =
    isChapter2 && typeof state.currentStep === "number" && state.currentStep >= 0;
  const isChapter3Step =
    isChapter3 && typeof state.currentStep === "number" && state.currentStep >= 0;

  // Helper function to check if a step is locked and why
  const getStepLockStatusLocal = (idx: number, sId: string) => {
    return getStepLockStatus(sId, effectiveTier, chapterIdx, idx);
  };

  return (
    <div
      className={`scrollbar-hide relative flex-1 overflow-y-auto px-4 pb-20 sm:px-6 ${JOURNEY_VIEW_TOP}`}
      style={isChapter1 || isChapter2 || isChapter3 ? { minHeight: "100vh" } : undefined}
    >
      <div className="animate-in fade-in relative z-10 mx-auto w-full max-w-[680px] duration-700">
        <div
          className={`mb-7 rounded-3xl border-[1.5px] border-solid bg-card p-6 shadow-[0_8px_40px_rgba(36,42,66,0.18),0_3px_16px_rgba(44,62,80,0.13)] transition-all duration-300 hover:scale-[1.018] hover:shadow-[0_16px_56px_rgba(36,42,66,0.22),0_6px_24px_rgba(44,62,80,0.18)] sm:p-8 ${
            isChapter3
              ? "border-[var(--rv-ch3-accent)]"
              : isChapter2
                ? "border-[var(--rv-ch2-accent)]"
                : "border-[var(--rv-ch1-accent)]"
          }`}
        >
          <div
            className={`mb-3 inline-flex items-center gap-1.5 rounded-full border px-[13px] py-[4px] text-[11px] font-bold tracking-[0.07em] uppercase ${
              isChapter3
                ? "border-[var(--rv-ch3-chip-border)] bg-[var(--rv-ch3-chip-bg)] text-[var(--rv-ch3-chip-text)]"
                : isChapter2
                  ? "border-[var(--rv-ch2-chip-border)] bg-[var(--rv-ch2-chip-bg)] text-[var(--rv-ch2-chip-text)]"
                  : "border-[var(--rv-ch1-chip-border)] bg-[var(--rv-ch1-chip-bg)] text-[var(--rv-ch1-chip-text)]"
            }`}
          >
            {isDone ? "✓ Completed" : isInProgress ? "In Progress" : "Not Started"}
          </div>
          <h1 className="mb-1 text-[clamp(22px,3vw,28px)] font-extrabold tracking-tight text-foreground">
            {(chapter.chapter_name || (chapter as any).name).replace(/^Stage\s[IVX]+:\s/, "")}
          </h1>
          <p className="mb-4 text-[14px] leading-[1.7] text-muted-foreground">
            {chapter.chapter_description || chapter.description}
          </p>

          <div className="flex items-center gap-2.5">
            <div
              className={`h-[7px] flex-1 overflow-hidden rounded-[13px] ${
                isChapter3
                  ? "bg-[var(--rv-ch3-chip-bg)]"
                  : isChapter2
                    ? "bg-[var(--rv-ch2-chip-bg)]"
                    : "bg-[var(--rv-ch1-chip-bg)]"
              }`}
            >
              <div
                className={`h-full rounded-[13px] shadow-[0_2.5px_12px_rgba(36,42,66,0.18)] transition-all duration-500 ${
                  isChapter3
                    ? "bg-[var(--rv-ch3-accent)] dark:bg-blue-950"
                    : isChapter2
                      ? "bg-[var(--rv-ch2)] dark:bg-purple-800"
                      : "bg-[var(--rv-ch1)]"
                }`}
                style={{ width: `${prog.pct}%` }}
              />
            </div>
            <div
              className={`text-[12px] font-bold ${
                isChapter3
                  ? "text-[var(--rv-ch3-accent)]"
                  : isChapter2
                    ? "text-[var(--rv-ch2-accent)]"
                    : "text-[var(--rv-ch1-accent)]"
              }`}
            >
              {prog.pct}%
            </div>
          </div>
        </div>

        {/* Branch Warning (Chapter 1 specific) */}
        {isChapter1 && !filingMethod && (
          <div className="animate-in slide-in-from-top-2 mb-3 flex items-start gap-2 rounded-[10px] border border-destructive/40 bg-destructive/10 p-[11px_14px] text-[12.5px] text-destructive duration-500">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <div>
              <strong className="mb-0.5 block font-bold">
                Action Required: Filing Method Not Selected
              </strong>
              <span>
                You must complete &quot;Choose Filing Method&quot; to unlock specific instructions
                for Chapter 1.
              </span>
            </div>
          </div>
        )}

        {/* Plan Card */}
        <div
          className={`mb-4 flex flex-col gap-3 rounded-2xl border-[1.5px] bg-card px-4 py-3 shadow-[0_4px_16px_rgba(0,0,0,0.08)] transition-all duration-300 hover:scale-[1.01] hover:shadow-[0_8px_24px_rgba(0,0,0,0.12)] sm:flex-row sm:items-center sm:gap-4 sm:px-5 sm:py-4 ${
            effectiveTier === "free"
              ? "border-blue-300/70 dark:border-blue-700/50"
              : effectiveTier === "basic"
                ? "border-teal-300/70 dark:border-teal-700/50"
                : effectiveTier === "premium"
                  ? "border-purple-300/70 dark:border-purple-700/50"
                  : "border-amber-400/70 dark:border-amber-700/50"
          }`}
        >
          <div
            className={`flex flex-shrink-0 items-center justify-center rounded-full border-2 shadow-[0_2px_8px_rgba(0,0,0,0.09)] transition-all ${
              effectiveTier === "free"
                ? "h-10 w-10 border-blue-300 bg-blue-50 dark:border-blue-700/60 dark:bg-blue-950/40 sm:h-12 sm:w-12"
                : effectiveTier === "basic"
                  ? "h-10 w-10 border-teal-300 bg-teal-50 dark:border-teal-700/60 dark:bg-teal-950/40 sm:h-12 sm:w-12"
                  : effectiveTier === "premium"
                    ? "h-10 w-10 border-purple-300 bg-purple-50 dark:border-purple-700/60 dark:bg-purple-950/40 sm:h-12 sm:w-12"
                    : "h-10 w-10 border-amber-400 bg-amber-50 dark:border-amber-700/60 dark:bg-amber-950/40 sm:h-12 sm:w-12"
            }`}
          >
            <span
              className={`plan-icon ${
                effectiveTier === "free"
                  ? "plan-icon--free"
                  : effectiveTier === "basic"
                    ? "plan-icon--basic"
                    : effectiveTier === "premium"
                      ? "plan-icon--premium"
                      : "plan-icon--executive"
              }`}
              style={{
                fontSize: 23,
                fontWeight: 600,
              }}
              aria-hidden="true"
            />
          </div>

          <p
            className={`m-0 flex-1 text-[12px] leading-relaxed font-semibold sm:text-[13px] ${
              effectiveTier === "free"
                ? "text-blue-800 dark:text-blue-200"
                : effectiveTier === "basic"
                  ? "text-teal-800 dark:text-teal-200"
                  : effectiveTier === "premium"
                    ? "text-purple-800 dark:text-purple-200"
                    : "text-amber-800 dark:text-amber-200"
            }`}
          >
            {effectiveTier === "free"
              ? "Upgrade to unlock the full roadmap, step-by-step guidance, and tools for your next steps."
              : effectiveTier === "basic"
                ? "Upgrade to Premium for step-by-step guidance, a document vault, and reminders."
                : effectiveTier === "premium"
                  ? "Upgrade to Executive for expert consultation, document reviews, and hands-on support."
                  : "Full plan active, complete tools and end-to-end support throughout the process."}
          </p>

          {effectiveTier !== "executive" && (
            <button
              onClick={() => setUpgradeModalFeature("checklist_engine")}
              className={`group relative inline-flex flex-shrink-0 items-center gap-1 overflow-hidden rounded-xl border border-white/15 px-4 py-2 text-[11px] font-bold whitespace-nowrap text-white shadow-md transition-all hover:-translate-y-0.5 hover:shadow-xl active:scale-[0.96] sm:gap-1.5 sm:px-5.5 sm:py-2.75 sm:text-[12.5px] ${
                effectiveTier === "free"
                  ? "bg-blue-600 hover:bg-blue-700"
                  : effectiveTier === "basic"
                    ? "bg-teal-600 hover:bg-teal-700"
                    : "bg-purple-600 hover:bg-purple-700"
              }`}
            >
              <span className="pointer-events-none absolute inset-0 translate-x-[-100%] bg-white/10 transition-transform duration-700 group-hover:translate-x-[100%]" />
              <span className="relative">Upgrade Plan</span>
              <ChevronRight
                size={14}
                strokeWidth={3}
                className="relative sm:h-[16px] sm:w-[16px]"
              />
            </button>
          )}
        </div>

        {/* Mobile Vertical Timeline Stepper View (< sm) */}
        <div className="relative flex flex-col gap-6 pl-10 sm:hidden">
          {/* Vertical Connecting Track Line */}
          <div
            className={`absolute top-3 bottom-3 left-[14px] w-[2px] ${
              isChapter3
                ? "bg-[var(--rv-ch3-accent)]/25"
                : isChapter2
                  ? "bg-[var(--rv-ch2-accent)]/25"
                  : "bg-[var(--rv-ch1-accent)]/25"
            }`}
          />

          {activeSteps.map((step) => {
            const sId = step.step_key || (step as any).id;
            const isCompleted = state.completedSteps.has(sId);
            const meta = stepMeta(step);
            const { isCurrent } = meta;
            const fullStepIdx = chapter.steps.findIndex(
              (s) => (s.step_key || (s as any).id) === sId
            );

            const lockStatus = getStepLockStatusLocal(meta.lockIdx, sId);
            const isStepLocked = lockStatus.isLocked;
            const accessTier = lockStatus.requiredPlan || "basic";
            const accessTierLabel =
              accessTier === "basic" ? "Basic" : accessTier === "premium" ? "Premium" : "Executive";

            const chapterBg = isChapter3
              ? "bg-[var(--rv-ch3-accent)] dark:bg-blue-950"
              : isChapter2
                ? "bg-[var(--rv-ch2)] dark:bg-purple-800"
                : "bg-[var(--rv-ch1)]";
            const chapterText = isChapter3
              ? "text-[var(--rv-ch3-accent)]"
              : isChapter2
                ? "text-[var(--rv-ch2-accent)]"
                : "text-[var(--rv-ch1-accent)]";
            const chapterBorder = isChapter3
              ? "border-[var(--rv-ch3-accent)]"
              : isChapter2
                ? "border-[var(--rv-ch2-accent)]"
                : "border-[var(--rv-ch1-accent)]";
            const chapterSoftBg = isChapter3
              ? "bg-[var(--rv-ch3-chip-bg)] text-[var(--rv-ch3-chip-text)] border-[var(--rv-ch3-chip-border)]"
              : isChapter2
                ? "bg-[var(--rv-ch2-chip-bg)] text-[var(--rv-ch2-chip-text)] border-[var(--rv-ch2-chip-border)]"
                : "bg-[var(--rv-ch1-chip-bg)] text-[var(--rv-ch1-chip-text)] border-[var(--rv-ch1-chip-border)]";

            return (
              <React.Fragment key={`mobile-${sId}`}>
              <div
                onClick={() => {
                  if (isStepLocked) {
                    const feat = lockStatus.feature || getModalFeatureForTier(lockStatus.requiredPlan!, sId);
                    setUpgradeModalFeature(feat);
                    return;
                  }
                  onSelectStep(chapterIdx, fullStepIdx);
                }}
                className="relative cursor-pointer select-none"
              >
                {/* Timeline Circle Node */}
                <div
                  className={`absolute top-0.5 -left-[37px] z-10 flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-extrabold shadow-xs transition-all ${
                    isCompleted
                      ? `${chapterBg} text-white`
                      : isCurrent
                        ? `${chapterBg} scale-105 text-white ring-4 ring-purple-900/15`
                        : isStepLocked
                          ? "border border-border bg-muted text-muted-foreground/50"
                          : "border-2 border-border bg-card text-muted-foreground"
                  }`}
                >
                  {isCompleted ? (
                    "✓"
                  ) : isStepLocked ? (
                    <Lock size={10} />
                  ) : (
                    meta.displayNum
                  )}
                </div>

                {/* Content Box */}
                {isCurrent ? (
                  <div className={`rounded-2xl border-2 ${chapterBorder} bg-card p-3.5 shadow-md`}>
                    <h4 className={`text-[14.5px] font-extrabold ${chapterText}`}>
                      {step.step_name || (step as any).name}
                    </h4>
                    {step.step_short_description && (
                      <p className="mt-0.5 text-[12px] leading-relaxed font-semibold text-muted-foreground">
                        {step.step_short_description}
                      </p>
                    )}
                    <div className="mt-2.5 flex items-center">
                      <span
                        className={`rounded-md ${chapterBg} px-2.5 py-1 text-[9.5px] font-extrabold tracking-wider text-white uppercase shadow-xs`}
                      >
                        Current Step
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="pt-0.5">
                    <h4
                      className={`text-[14px] leading-snug font-bold ${isCompleted ? "text-foreground" : isStepLocked ? "text-muted-foreground/50" : "text-foreground"}`}
                    >
                      {step.step_name || (step as any).name}
                    </h4>
                    {step.step_short_description && (
                      <p
                        className={`mt-0.5 text-[11.5px] leading-normal font-semibold ${isStepLocked ? "text-muted-foreground/50" : "text-muted-foreground"}`}
                      >
                        {step.step_short_description}
                      </p>
                    )}

                    {isCompleted && (
                      <div className="mt-1.5 flex items-center">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border ${chapterSoftBg} px-2 py-0.5 text-[10px] font-bold`}
                        >
                          Completed
                        </span>
                      </div>
                    )}

                    {isStepLocked && (
                      <div className="mt-1.5 flex items-center">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                            accessTier === "basic"
                              ? "border-teal-300 bg-teal-50 text-teal-800 dark:border-teal-700/60 dark:bg-teal-950/40 dark:text-teal-200"
                              : accessTier === "premium"
                                ? "border-purple-300 bg-purple-50 text-purple-800 dark:border-purple-700/60 dark:bg-purple-950/40 dark:text-purple-200"
                                : "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
                          }`}
                        >
                          <Lock size={10} />
                          <span>{accessTierLabel}</span>
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* F-4 per-applicant collapsible sub-tasks */}
                {isPerApplicantStep(step) &&
                  !isStepLocked &&
                  activeApplicants.length > 0 &&
                  (getApplicantsForStep(step, activeApplicants).length > 0 ||
                    getApplicantsMissingDobForStep(step, activeApplicants).length > 0) &&
                  (() => {
                    const summary = getStepApplicantProgress(
                      step,
                      { applicants: state.applicantProgressByStep[sId] },
                      activeApplicants
                    );
                    const isSubtasksExpanded = expandedApplicantStepIds.has(sId);
                    return (
                      <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={(e) => toggleApplicantAccordion(e, sId)}
                          aria-expanded={isSubtasksExpanded}
                          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[11px] font-semibold text-foreground transition hover:bg-muted"
                        >
                          <PeopleInitials people={getApplicantsForStep(step, activeApplicants)} />
                          <span>
                            {summary.done} of {summary.counted} people
                          </span>
                          <ChevronDown
                            className={`h-3 w-3 text-muted-foreground transition-transform duration-200 ${
                              isSubtasksExpanded ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                        {isSubtasksExpanded && (
                          <div className="mt-2 rounded-xl border border-border/80 bg-muted/40 p-2.5 dark:bg-muted/25">
                            <ApplicantSubtaskList
                              step={step}
                              applicants={activeApplicants}
                              progress={state.applicantProgressByStep[sId]}
                              compact
                              onSelectApplicant={(applicantId) =>
                                onSelectStep(chapterIdx, fullStepIdx, applicantId)
                              }
                            />
                          </div>
                        )}
                      </div>
                    );
                  })()}
              </div>
              </React.Fragment>
            );
          })}
        </div>

        {/* Desktop Step Cards View (sm:flex) */}
        <div className="hidden flex-col gap-2.5 sm:flex">
          {activeSteps.map((step, idx) => {
            const sId = step.step_key || (step as any).id;
            const isCompleted = state.completedSteps.has(sId);
            const meta = stepMeta(step);
            const { isCurrent } = meta;
            const fullStepIdx = chapter.steps.findIndex(
              (s) => (s.step_key || (s as any).id) === sId
            );

            // Check if step is locked
            const lockStatus = getStepLockStatusLocal(meta.lockIdx, sId);
            const isStepLocked = lockStatus.isLocked;
            const accessTier = lockStatus.requiredPlan || "basic";
            const accessTierLabel =
              accessTier === "basic" ? "Basic" : accessTier === "premium" ? "Premium" : "Executive";

            const chAccentBorder = isChapter3
              ? "border-[var(--rv-ch3-accent)]"
              : isChapter2
                ? "border-[var(--rv-ch2-accent)]"
                : "border-[var(--rv-ch1-accent)]";
            const chSoftBorder = isChapter3
              ? "border-[var(--rv-ch3-chip-border)]"
              : isChapter2
                ? "border-[var(--rv-ch2-chip-border)]"
                : "border-[var(--rv-ch1-chip-border)]";
            const chTitleText = isChapter3
              ? "text-[var(--rv-ch3-accent)]"
              : isChapter2
                ? "text-[var(--rv-ch2-accent)]"
                : "text-[var(--rv-ch1-accent)]";
            const chSolidBg = isChapter3
              ? "bg-[var(--rv-ch3-accent)] dark:bg-blue-950"
              : isChapter2
                ? "bg-[var(--rv-ch2)] dark:bg-purple-800"
                : "bg-[var(--rv-ch1)]";

            let borderColor = chAccentBorder;
            let bgColor = "bg-card";
            let textColor = chTitleText;
            let iconBg = "bg-card";
            let iconBorder = borderColor;
            let iconText = textColor;

            // If step is locked, keep content legible while indicating locked state
            if (isStepLocked) {
              borderColor = "border-border";
              bgColor = "bg-muted/50";
              textColor = "text-muted-foreground";
              iconBg = "bg-muted";
              iconBorder = "border-border";
              iconText = "text-muted-foreground/50";
            } else if (isCompleted) {
              borderColor = chAccentBorder;
              bgColor = chSolidBg;
              textColor = "text-white";
              iconBg = "bg-zinc-50/20";
              iconBorder = "border-zinc-50/50";
              iconText = "text-white";
            } else if (isCurrent) {
              borderColor = chAccentBorder;
              bgColor = "bg-card/90 backdrop-blur-sm";
              textColor = chTitleText;
              iconBg = "bg-card";
              iconBorder = borderColor;
              iconText = textColor;
            } else {
              borderColor = chSoftBorder;
              bgColor = "bg-card";
              textColor = chTitleText;
              iconBg = "bg-card";
              iconBorder = borderColor;
              iconText = textColor;
            }

            const hasApplicantSubtasks =
              isPerApplicantStep(step) &&
              !isStepLocked &&
              activeApplicants.length > 0 &&
              (getApplicantsForStep(step, activeApplicants).length > 0 ||
                getApplicantsMissingDobForStep(step, activeApplicants).length > 0);
            const isSubtasksExpanded = hasApplicantSubtasks && expandedApplicantStepIds.has(sId);
            const applicantSummary = hasApplicantSubtasks
              ? getStepApplicantProgress(
                  step,
                  { applicants: state.applicantProgressByStep[sId] },
                  activeApplicants
                )
              : null;

            return (
              <React.Fragment key={sId}>
              <div
                onClick={() => {
                  if (isStepLocked) {
                    const feat = lockStatus.feature || getModalFeatureForTier(lockStatus.requiredPlan!, sId);
                    setUpgradeModalFeature(feat);
                    return;
                  }
                  onSelectStep(chapterIdx, fullStepIdx);
                }}
                className={`group animate-in fade-in slide-in-from-right-2 flex cursor-pointer flex-col rounded-[13px] border-[1.5px] px-5 py-3.5 transition-all duration-500 ${borderColor} ${bgColor} relative ${
                  isCompleted
                    ? "shadow-[0_8px_32px_rgba(36,42,66,0.18),0_3px_16px_rgba(44,62,80,0.13)]"
                    : "shadow-[0_4px_20px_rgba(36,42,66,0.13),0_2px_8px_rgba(44,62,80,0.10)] hover:shadow-[0_8px_32px_rgba(36,42,66,0.18),0_3px_16px_rgba(44,62,80,0.13)]"
                } active:scale-[0.98] ${!isStepLocked && isCurrent ? (isChapter3 ? "before:bg-[var(--rv-ch3-accent)]" : isChapter2 ? "before:bg-[var(--rv-ch2-accent)]" : "before:bg-[var(--rv-ch1-accent)]") + ' before:content-[" "] before:absolute before:inset-y-1 before:left-0 before:w-1.5 before:rounded-full' : ""} `}
                style={{ animationDelay: `${idx * 40}ms` }}
              >
                <div className="flex w-full items-center gap-5">
                  <div className="relative flex shrink-0 items-center">
                    <div
                      className={`flex items-center justify-center rounded-full border-2 text-[10px] font-bold tracking-[0.04em] transition-all ${iconBg} ${iconBorder} ${iconText} h-7 w-7 shadow-[0_1.5px_6px_rgba(36,42,66,0.10)]`}
                    >
                      {isCompleted ? (
                        "✓"
                      ) : (
                        meta.displayNum
                      )}
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className={`text-[14px] leading-[1.3] font-semibold ${textColor}`}>
                      {step.step_name || (step as any).name}
                    </div>
                    <div
                      className={`mt-0.25 text-[11.5px] font-semibold ${isStepLocked ? "text-muted-foreground/50" : isCompleted ? "text-white/80" : "text-muted-foreground"}`}
                    >
                      {step.step_short_description || ""}
                    </div>
                  </div>
                  {hasApplicantSubtasks && applicantSummary && (
                    <button
                      type="button"
                      onClick={(e) => toggleApplicantAccordion(e, sId)}
                      aria-expanded={isSubtasksExpanded}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                        isCompleted
                          ? "border-white/30 bg-white/15 text-white hover:bg-white/25"
                          : "border-border bg-muted/50 text-foreground hover:bg-muted"
                      }`}
                    >
                      <PeopleInitials
                        people={getApplicantsForStep(step, activeApplicants)}
                        onDark={isCompleted}
                      />
                      <span>
                        {applicantSummary.done} of {applicantSummary.counted} people
                      </span>
                      <ChevronDown
                        className={`h-3 w-3 transition-transform duration-200 ${
                          isSubtasksExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  )}
                  {isStepLocked ? (
                    <div
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-[0.03em] ${
                        accessTier === "basic"
                          ? "border-teal-300 bg-teal-50 text-teal-800 dark:border-teal-700/60 dark:bg-teal-950/40 dark:text-teal-200"
                          : accessTier === "premium"
                            ? "border-purple-300 bg-purple-50 text-purple-800 dark:border-purple-700/60 dark:bg-purple-950/40 dark:text-purple-200"
                            : "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
                      }`}
                    >
                      <Lock size={10} strokeWidth={2.5} />
                      <span>{accessTierLabel}</span>
                    </div>
                  ) : (
                    <ChevronRight
                      className={`shrink-0 opacity-40 ${isCompleted ? "text-white" : "text-muted-foreground"}`}
                      size={14}
                      strokeWidth={3}
                    />
                  )}
                </div>

                {/* Collapsible F-4 per-applicant sub-tasks */}
                {isSubtasksExpanded && (
                  <div
                    className={`mt-3 rounded-xl border p-3 ${
                      isCompleted
                        ? "border-white/20 bg-white/10 text-white backdrop-blur-xs"
                        : "border-border/80 bg-muted/40 pl-12 dark:bg-muted/25"
                    }`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <ApplicantSubtaskList
                      step={step}
                      applicants={activeApplicants}
                      progress={state.applicantProgressByStep[sId]}
                      surface={isCompleted ? "onDark" : "default"}
                      compact
                      onSelectApplicant={(applicantId) =>
                        onSelectStep(chapterIdx, fullStepIdx, applicantId)
                      }
                    />
                  </div>
                )}
              </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {upgradeModalFeature && (
        <UpgradeModal
          feature={upgradeModalFeature}
          currentTier={effectiveTier}
          onClose={() => setUpgradeModalFeature(null)}
        />
      )}
    </div>
  );
}
