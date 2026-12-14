"use client";

import { JOURNEY_VIEW_TOP } from "@/app/components/journey-engine/viewSpacing";
import React, { useMemo, useState } from "react";
import { ChevronRight, AlertTriangle, Lock } from "lucide-react";
import { RoadmapData } from "@/app/(tools)/(visa)/visa-category/[visa-journey]/components/types";
import { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";
import { getActiveStepsForStage, getStageProgress } from "./journeyHelpers";
import { useJourneyPlan } from "@/app/context/useJourneyPlan";
import { UpgradeModal } from "@/app/components/entitlements/UpgradeModal";
import { PlanTier } from "@/lib/entitlements/config";
import {
  getStepLockStatus,
  HARD_LOCK_RULES,
  getModalFeatureForTier,
} from "@/lib/entitlements/hardLockRules";

interface ChapterViewProps {
  data: RoadmapData;
  chapterIdx: number;
  state: WizardState;
  onBack: () => void;
  onSelectStep: (chapterIdx: number, stepIdx: number) => void;
}

export function ChapterView({ data, chapterIdx, state, onBack, onSelectStep }: ChapterViewProps) {
  const plan = useJourneyPlan(state);
  const [upgradeModalFeature, setUpgradeModalFeature] = useState<string | null>(null);

  const chapters = data.chapters || (data as any).stages;
  const chapter = chapters[chapterIdx];

  const filingMethod = state.metadata?.filingMethod || state.filingType;

  const activeSteps = useMemo(
    () => getActiveStepsForStage(data, chapterIdx, state.metadata, state.filingType),
    [data, chapterIdx, state.metadata, state.filingType]
  );

  const prog = useMemo(() => getStageProgress(data, chapterIdx, state), [data, chapterIdx, state]);

  const isDone = prog.pct === 100;
  const isInProgress = prog.pct > 0 && prog.pct < 100;

  const isChapter1 = chapterIdx === 0;
  const effectiveTier = plan.tier;
  const isFreeTier = effectiveTier === "free";
  const upgradeIconClass =
    effectiveTier === "free"
      ? "plan-icon--basic"
      : effectiveTier === "basic"
        ? "plan-icon--premium"
        : "plan-icon--executive";

  // Chapter backgrounds
  // const chapter1Bg = "/assets/images/chapter1-bg.png";
  // const chapter1StepBg = "/assets/images/ch1steps-bg.png";
  // const chapter2Bg = "/assets/images/chapter-2-bg.png";
  // const chapter2StepBg = "/assets/images/ch2steps-bg.png";
  // const chapter3Bg = "/assets/images/chapter-3-bg.png";
  // const chapter3StepBg = "/assets/images/ch3steps-bg.png";

  const isChapter2 = chapterIdx === 1;
  const isChapter3 = chapterIdx === 2;

  const chSolidBg = isChapter3
    ? "bg-[var(--rv-ch3-accent)] dark:bg-blue-950"
    : isChapter2
      ? "bg-[var(--rv-ch2)] dark:bg-purple-800"
      : "bg-[var(--rv-ch1)]";
  const chBarBefore = isChapter3
    ? 'before:bg-[var(--rv-ch3-accent)] before:content-[""] before:absolute before:inset-y-1 before:left-0 before:w-1.5 before:rounded-full'
    : isChapter2
      ? 'before:bg-[var(--rv-ch2-accent)] before:content-[""] before:absolute before:inset-y-1 before:left-0 before:w-1.5 before:rounded-full'
      : 'before:bg-[var(--rv-ch1-accent)] before:content-[""] before:absolute before:inset-y-1 before:left-0 before:w-1.5 before:rounded-full';
  const chBorder = isChapter3
    ? "border-[var(--rv-ch3-accent)]"
    : isChapter2
      ? "border-[var(--rv-ch2-accent)]"
      : "border-[var(--rv-ch1-accent)]";
  const chTitleText = isChapter3
    ? "text-[var(--rv-ch3-accent)]"
    : isChapter2
      ? "text-[var(--rv-ch2-accent)]"
      : "text-[var(--rv-ch1-accent)]";
  const chRing = isChapter3
    ? "ring-blue-500/15"
    : isChapter2
      ? "ring-purple-500/15"
      : "ring-indigo-500/15";
  const chBadgeCls = isChapter3
    ? "border-[var(--rv-ch3-chip-border)] bg-[var(--rv-ch3-chip-bg)] text-[var(--rv-ch3-chip-text)]"
    : isChapter2
      ? "border-[var(--rv-ch2-chip-border)] bg-[var(--rv-ch2-chip-bg)] text-[var(--rv-ch2-chip-text)]"
      : "border-[var(--rv-ch1-chip-border)] bg-[var(--rv-ch1-chip-bg)] text-[var(--rv-ch1-chip-text)]";
  const chSoftBorder = isChapter3
    ? "border-[var(--rv-ch3-chip-border)]"
    : isChapter2
      ? "border-[var(--rv-ch2-chip-border)]"
      : "border-[var(--rv-ch1-chip-border)]";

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
      {/* Fullscreen background for Chapter 1, 2, 3 and their steps */}
      {/* Only show the special step background for Chapter 3 steps */}
      {isChapter3 && !isChapter3Step && (
        <div
          className="pointer-events-none fixed inset-0 z-0 bg-cover bg-fixed bg-center bg-no-repeat"
          // style={{
          //   backgroundImage: `url(${chapter3Bg})`,
          //   opacity: 0.5,
          // }}
        />
      )}
      {isChapter1 && !isChapter1Step && (
        <div
          className="pointer-events-none fixed inset-0 z-0 bg-cover bg-fixed bg-center bg-no-repeat"
          // style={{
          //   backgroundImage: `url(${chapter1Bg})`,
          //   opacity: 0.35,
          // }}
        />
      )}
      {/* For Chapter 1 and 2, show only their main backgrounds, never the step backgrounds */}
      {/* Only one Chapter 1 background overlay, toned down */}
      {isChapter2 && !isChapter2Step && (
        <div
          className="pointer-events-none fixed inset-0 z-0 bg-cover bg-fixed bg-center bg-no-repeat"
          // style={{
          //   backgroundImage: `url(${chapter2Bg})`,
          //   opacity: 0.5,
          // }}
        />
      )}

      <div className="animate-in fade-in relative z-10 mx-auto w-full max-w-[680px] duration-700">
        {/* Removed Unlock Chapter 2 TEMP button */}
        {/* <button
          onClick={onBack}
          className="flex items-center gap-2 text-[12.5px] font-bold text-primary hover:text-primary/80 transition-colors mb-6 group"
        >
          <ArrowLeft
            size={16}
            className="group-hover:-translate-x-1 transition-transform"
            strokeWidth={2.5}
          />
          Back to Dashboard
        </button> */}

        <div
          className={`mb-7 rounded-3xl border border-border bg-card p-6 shadow-sm transition-all duration-300 hover:shadow-md sm:p-8`}
        >
          <div
            className={`mb-3 inline-flex items-center gap-1.5 rounded-full border px-[13px] py-[4px] text-[11px] font-bold tracking-[0.07em] uppercase ${
              isDone || isInProgress
                ? chBadgeCls
                : "border-border bg-muted text-muted-foreground"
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
            <div className="h-[7px] flex-1 overflow-hidden rounded-[13px] bg-muted">
              <div
                className={`h-full rounded-[13px] ${chSolidBg} transition-all duration-500`}
                style={{
                  width: `${prog.pct}%`,
                }}
              />
            </div>
            <div className="text-[12px] font-bold text-foreground">
              {prog.pct}%
            </div>
          </div>
        </div>

        {/* Branch Warning (Chapter 1 specific) */}
        {isChapter1 && !filingMethod && (
          <div className="animate-in slide-in-from-top-2 mb-3 flex items-start gap-2 rounded-[10px] border border-destructive/30 bg-destructive/10 p-[11px_14px] text-[12.5px] text-destructive duration-500">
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
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-sm transition-all duration-300 hover:shadow-md sm:flex-row sm:items-center sm:gap-4 sm:px-5 sm:py-4">
          <div className="flex flex-shrink-0 items-center justify-center rounded-full border border-border bg-muted h-10 w-10 sm:h-12 sm:w-12 shadow-sm transition-all">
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

          <p className="m-0 flex-1 text-[12px] leading-relaxed font-semibold text-foreground/90 sm:text-[13px]">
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
              className="group relative inline-flex flex-shrink-0 items-center gap-1 overflow-hidden rounded-xl border border-primary/20 bg-primary px-4 py-2 text-[11px] font-bold whitespace-nowrap text-primary-foreground shadow-sm transition-all hover:bg-primary/90 active:scale-[0.96] sm:gap-1.5 sm:px-5.5 sm:py-2.75 sm:text-[12.5px]"
            >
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
          <div className="absolute top-3 bottom-3 left-[14px] w-[2px] bg-border" />

          {activeSteps.map((step, idx) => {
            const sId = step.step_key || (step as any).id;
            const isCompleted = state.completedSteps.has(sId);
            const isCurrent =
              !isCompleted &&
              activeSteps
                .slice(0, idx)
                .every((s) => state.completedSteps.has(s.step_key || (s as any).id));
            const fullStepIdx = chapter.steps.findIndex(
              (s) => (s.step_key || (s as any).id) === sId
            );

            const lockStatus = getStepLockStatusLocal(idx, sId);
            const isStepLocked = lockStatus.isLocked;
            const accessTier = lockStatus.requiredPlan || "basic";
            const accessTierLabel =
              accessTier === "basic" ? "Basic" : accessTier === "premium" ? "Premium" : "Executive";

            const chapterBg = chSolidBg;
            const chapterBorder = chBorder;

            return (
              <div
                key={`mobile-${sId}`}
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
                        ? `${chapterBg} scale-105 text-white ring-4 ${chRing}`
                        : isStepLocked
                          ? "border border-border bg-muted text-muted-foreground/60"
                          : "border-2 border-border bg-card text-muted-foreground"
                  }`}
                >
                  {isCompleted ? "✓" : isStepLocked ? <Lock size={10} /> : idx + 1}
                </div>

                {/* Content Box */}
                {isCurrent ? (
                  <div className={`rounded-2xl border-2 ${chapterBorder} bg-card p-3.5 shadow-md`}>
                    <h4 className="text-[14.5px] font-extrabold text-foreground">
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
                      className={`text-[14px] leading-snug font-bold ${isCompleted ? "text-muted-foreground" : isStepLocked ? "text-muted-foreground/60" : "text-foreground"}`}
                    >
                      {step.step_name || (step as any).name}
                    </h4>
                    {step.step_short_description && (
                      <p className="mt-0.5 text-[11.5px] leading-normal font-semibold text-muted-foreground">
                        {step.step_short_description}
                      </p>
                    )}

                    {isCompleted && (
                      <div className="mt-1.5 flex items-center">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border ${chBadgeCls} px-2 py-0.5 text-[10px] font-bold`}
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
                              ? "border-teal-500/30 bg-teal-500/10 text-teal-600 dark:text-teal-400"
                              : accessTier === "premium"
                                ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                                : "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          <Lock size={10} />
                          <span>{accessTierLabel}</span>
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Desktop Step Cards View (sm:flex) */}
        <div className="hidden flex-col gap-2.5 sm:flex">
          {activeSteps.map((step, idx) => {
            const sId = step.step_key || (step as any).id;
            const isCompleted = state.completedSteps.has(sId);
            const isCurrent =
              !isCompleted &&
              activeSteps
                .slice(0, idx)
                .every((s) => state.completedSteps.has(s.step_key || (s as any).id));
            const fullStepIdx = chapter.steps.findIndex(
              (s) => (s.step_key || (s as any).id) === sId
            );

            // Check if step is locked
            const lockStatus = getStepLockStatusLocal(idx, sId);
            const isStepLocked = lockStatus.isLocked;
            const accessTier = lockStatus.requiredPlan || "basic";
            const accessTierLabel =
              accessTier === "basic" ? "Basic" : accessTier === "premium" ? "Premium" : "Executive";

            let borderColor = "border-border";
            let bgColor = "bg-card";
            let textColor = "text-foreground";
            let descColor = "text-muted-foreground";
            let iconBg = "bg-muted";
            let iconBorder = "border-border";
            let iconText = "text-muted-foreground";

            if (isStepLocked) {
              borderColor = "border-border";
              bgColor = "bg-muted/30";
              textColor = "text-muted-foreground/60";
              descColor = "text-muted-foreground/60";
              iconBg = "bg-muted";
              iconBorder = "border-border";
              iconText = "text-muted-foreground/40";
            } else if (isCompleted) {
              borderColor = chBorder;
              bgColor = chSolidBg;
              textColor = "text-white";
              descColor = "text-white/80";
              iconBg = "bg-zinc-50/20";
              iconBorder = "border-zinc-50/50";
              iconText = "text-white";
            } else if (isCurrent) {
              borderColor = chBorder;
              bgColor = `bg-card shadow-md ring-2 ${chRing}`;
              textColor = chTitleText;
              descColor = "text-muted-foreground";
              iconBg = "bg-card border-2";
              iconBorder = chBorder;
              iconText = chTitleText;
            } else {
              borderColor = chSoftBorder;
              bgColor = "bg-card hover:bg-muted/20";
              textColor = chTitleText;
              descColor = "text-muted-foreground";
              iconBg = "bg-card border-2";
              iconBorder = chSoftBorder;
              iconText = chTitleText;
            }

            return (
              <div
                key={sId}
                onClick={() => {
                  if (isStepLocked) {
                    // Show upgrade modal with tier-appropriate feature
                    const feat = lockStatus.feature || getModalFeatureForTier(lockStatus.requiredPlan!, sId);
                    setUpgradeModalFeature(feat);
                    return;
                  }
                  // Step is accessible — open it normally
                  onSelectStep(chapterIdx, fullStepIdx);
                }}
                className={`group animate-in fade-in slide-in-from-right-2 flex cursor-pointer items-center gap-5 rounded-[13px] border px-5 py-3.5 transition-all duration-300 ${borderColor} ${bgColor} relative shadow-sm hover:shadow-md active:scale-[0.98] ${
                  !isStepLocked && isCurrent ? chBarBefore : ""
                }`}
                style={{ animationDelay: `${idx * 40}ms` }}
              >
                <div className="relative flex shrink-0 items-center">
                  <div
                    className={`flex items-center justify-center rounded-full border text-[10px] font-bold tracking-[0.04em] transition-all ${iconBg} ${iconBorder} ${iconText} h-7 w-7 shadow-xs`}
                  >
                    {isCompleted ? "✓" : idx + 1}
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className={`text-[14px] leading-[1.3] font-semibold ${textColor}`}>
                    {step.step_name || (step as any).name}
                  </div>
                  <div className={`mt-0.25 text-[11.5px] font-semibold ${descColor}`}>
                    {step.step_short_description || ""}
                  </div>
                </div>
                {isStepLocked ? (
                  <div
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-[0.03em] ${
                      accessTier === "basic"
                        ? "border-teal-500/30 bg-teal-500/10 text-teal-600 dark:text-teal-400"
                        : accessTier === "premium"
                          ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                          : "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    <Lock size={10} strokeWidth={2.5} />
                    <span>{accessTierLabel}</span>
                  </div>
                ) : (
                  <ChevronRight
                    className={`shrink-0 ${isCompleted ? "text-white/70" : "text-muted-foreground/40"}`}
                    size={14}
                    strokeWidth={3}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Upgrade Modal for free tier step limit */}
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
