"use client";

import { JOURNEY_VIEW_TOP } from "@/app/components/journey-engine/viewSpacing";
import React, { useMemo, useState } from "react";
import { ChevronRight, AlertTriangle, Lock } from "lucide-react";
import { RoadmapDataV3 } from "./types";
import { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";
import {
  getActiveStepsForStage,
  getStageProgress,
  getApplicantsForStep,
  getStepApplicantProgress,
  resolveApplicantsList,
} from "./journeyHelpers";
import { useJourneyPlan } from "@/app/context/useJourneyPlan";
import { useCandidate } from "@/app/context/CandidateContext";
import { UpgradeModal } from "@/app/components/entitlements/UpgradeModal";
import { getStepLockStatus, getModalFeatureForTier } from "@/lib/entitlements/hardLockRules";
// import Image from "next/image";

interface ChapterViewProps {
  data: RoadmapDataV3;
  chapterIdx: number;
  state: WizardState;
  onBack: () => void;
  onSelectStep: (chapterIdx: number, stepIdx: number, applicantId?: string) => void;
}

export function ChapterView({ data, chapterIdx, state, onBack, onSelectStep }: ChapterViewProps) {
  const plan = useJourneyPlan(state);
  const effectiveTier = plan.tier;
  const [upgradeModalFeature, setUpgradeModalFeature] = useState<string | null>(null);

  let candidateCtx;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    candidateCtx = useCandidate();
  } catch {
    candidateCtx = undefined;
  }

  const applicants = useMemo(
    () => resolveApplicantsList(candidateCtx?.activeApplicants, state.metadata),
    [candidateCtx?.activeApplicants, state.metadata]
  );

  const chapters = data.chapters;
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
          className={`mb-7 rounded-3xl border-[1.5px] border-solid bg-gradient-to-br from-white via-white/95 to-neutral-50 p-6 shadow-[0_8px_40px_rgba(36,42,66,0.18),0_3px_16px_rgba(44,62,80,0.13)] transition-all duration-300 hover:scale-[1.018] hover:shadow-[0_16px_56px_rgba(36,42,66,0.22),0_6px_24px_rgba(44,62,80,0.18)] sm:p-8 ${isChapter3 ? "border-[#051738]" : isChapter2 ? "border-[#520a50]" : "border-[#8284bf]"} `}
        >
          <div
            className={`mb-3 inline-flex items-center gap-1.5 rounded-full border px-[13px] py-[4px] text-[11px] font-bold tracking-[0.07em] uppercase ${
              isDone
                ? isChapter3
                  ? "border-[#051738] bg-[#e8ecf3] text-[#051738]"
                  : isChapter2
                    ? "border-[#520a50] bg-[#f4e6f3] text-[#520a50]"
                    : "border-[#8284bf] bg-[#f0f1fb] text-[#8284bf]"
                : isInProgress
                  ? isChapter3
                    ? "border-[#051738] bg-[#e8ecf3] text-[#051738]"
                    : isChapter2
                      ? "border-[#520a50] bg-[#f4e6f3] text-[#520a50]"
                      : "border-[#8284bf] bg-[#f0f1fb] text-[#8284bf]"
                  : isChapter3
                    ? "border-[#051738] bg-[#e8ecf3] text-[#051738]"
                    : isChapter2
                      ? "border-[#520a50] bg-[#f4e6f3] text-[#520a50]"
                      : "border-[#8284bf] bg-[#f0f1fb] text-[#8284bf]"
            }`}
          >
            {isDone ? "✓ Completed" : isInProgress ? "In Progress" : "Not Started"}
          </div>
          <h1 className="mb-1 text-[clamp(22px,3vw,28px)] font-extrabold tracking-tight text-[#1a2236]">
            {(chapter.chapter_name || (chapter as any).name).replace(/^Stage\s[IVX]+:\s/, "")}
          </h1>
          <p className="mb-4 text-[14px] leading-[1.7] text-[#3a4f63]">
            {chapter.chapter_description || chapter.description}
          </p>

          <div className="flex items-center gap-2.5">
            <div
              className={`h-[7px] flex-1 overflow-hidden rounded-[13px] ${isChapter3 ? "bg-[#e8ecf3]" : isChapter2 ? "bg-[#f4e6f3]" : "bg-[#f0f1fb]"}`}
            >
              <div
                className="h-full rounded-[13px] shadow-[0_2.5px_12px_rgba(36,42,66,0.18)] transition-all duration-500"
                style={{
                  width: `${prog.pct}%`,
                  background: isChapter3 ? "#051738" : isChapter2 ? "#520a50" : "#8284bf",
                }}
              />
            </div>
            <div
              className={`text-[12px] font-bold ${isChapter3 ? "text-[#051738]" : isChapter2 ? "text-[#2f062e]" : "text-[#4e518c]"}`}
            >
              {prog.pct}%
            </div>
          </div>
        </div>

        {/* Branch Warning (Chapter 1 specific) */}
        {isChapter1 && !filingMethod && (
          <div className="animate-in slide-in-from-top-2 mb-3 flex items-start gap-2 rounded-[10px] border border-[#f7c6c6] bg-[#fff6f6] p-[11px_14px] text-[12.5px] text-[#c85a5a] duration-500">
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
          className={`mb-4 flex flex-col gap-3 rounded-2xl border-[1.5px] bg-white px-4 py-3 shadow-[0_4px_16px_rgba(0,0,0,0.08)] transition-all duration-300 hover:scale-[1.01] hover:shadow-[0_8px_24px_rgba(0,0,0,0.12)] sm:flex-row sm:items-center sm:gap-4 sm:px-5 sm:py-4 ${
            effectiveTier === "free"
              ? "border-[#a8c4e0]"
              : effectiveTier === "basic"
                ? "border-[#7fbfba]"
                : effectiveTier === "premium"
                  ? "border-[#b399d8]"
                  : "border-[#d4a855]"
          }`}
        >
          <div
            className={`flex flex-shrink-0 items-center justify-center rounded-full border-2 shadow-[0_2px_8px_rgba(0,0,0,0.09)] transition-all ${
              effectiveTier === "free"
                ? "h-10 w-10 border-[#8fa8d4] bg-[#f0f4fb] sm:h-12 sm:w-12"
                : effectiveTier === "basic"
                  ? "h-10 w-10 border-[#bfe5e2] bg-[#eef9f8] sm:h-12 sm:w-12"
                  : effectiveTier === "premium"
                    ? "h-10 w-10 border-[#a088d8] bg-[#faf7fe] sm:h-12 sm:w-12"
                    : "h-10 w-10 border-[#c9a855] bg-[#fef9f0] sm:h-12 sm:w-12"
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
                ? "text-[#2e4f72]"
                : effectiveTier === "basic"
                  ? "text-[#0f6f6d]"
                  : effectiveTier === "premium"
                    ? "text-[#332d80]"
                    : "text-[#6b4a0d]"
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
                  ? "bg-[#7fa8d8] hover:bg-[#6f98cc]"
                  : effectiveTier === "basic"
                    ? "bg-[#2f9a95] hover:bg-[#257e7a]"
                    : "bg-[#9b7dd8] hover:bg-[#8b6dcf]"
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
              isChapter3 ? "bg-[#051738]/25" : isChapter2 ? "bg-[#520a50]/25" : "bg-[#8284bf]/25"
            }`}
          />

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

            const isPerApplicant = step.applicant_scope === "per_applicant";
            const visibleApplicants = isPerApplicant ? getApplicantsForStep(step, applicants) : [];
            const showMultiApplicant = isPerApplicant && visibleApplicants.length > 1;
            const applicantProgress = showMultiApplicant
              ? getStepApplicantProgress(step, state.stepMetadata?.[sId], applicants)
              : null;
            const stepApplicantsMeta = state.stepMetadata?.[sId]?.applicants || {};

            const chapterBg = isChapter3
              ? "bg-[#051738]"
              : isChapter2
                ? "bg-[#520a50]"
                : "bg-[#8284bf]";
            const chapterText = isChapter3
              ? "text-[#051738]"
              : isChapter2
                ? "text-[#520a50]"
                : "text-[#8284bf]";
            const chapterBorder = isChapter3
              ? "border-[#051738]"
              : isChapter2
                ? "border-[#520a50]"
                : "border-[#8284bf]";
            const chapterSoftBg = isChapter3
              ? "bg-[#051738]/10 text-[#051738] border-[#051738]/20"
              : isChapter2
                ? "bg-[#520a50]/10 text-[#520a50] border-[#520a50]/20"
                : "bg-[#8284bf]/10 text-[#8284bf] border-[#8284bf]/20";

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
                        ? `${chapterBg} scale-105 text-white ring-4 ring-purple-900/15`
                        : isStepLocked
                          ? "border border-slate-300 bg-slate-200 text-slate-400"
                          : "border-2 border-slate-300 bg-white text-slate-600"
                  }`}
                >
                  {isCompleted ? "✓" : isStepLocked ? <Lock size={10} /> : idx + 1}
                </div>

                {/* Content Box */}
                {isCurrent ? (
                  <div className={`rounded-2xl border-2 ${chapterBorder} bg-white p-3.5 shadow-md`}>
                    <h4 className={`text-[14.5px] font-extrabold ${chapterText}`}>
                      {step.step_name || (step as any).name}
                    </h4>
                    {step.step_short_description && (
                      <p className="mt-0.5 text-[12px] leading-relaxed font-semibold text-slate-600">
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
                      className={`text-[14px] leading-snug font-bold ${isCompleted ? "text-slate-900" : isStepLocked ? "text-slate-400" : "text-slate-800"}`}
                    >
                      {step.step_name || (step as any).name}
                    </h4>
                    {step.step_short_description && (
                      <p
                        className={`mt-0.5 text-[11.5px] leading-normal font-semibold ${isCompleted ? "text-slate-500" : isStepLocked ? "text-slate-400" : "text-slate-500"}`}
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

                    {showMultiApplicant && applicantProgress && !isStepLocked && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <span className="rounded-full border border-[#d0e4f7] bg-[#f4f8fd] px-2 py-0.5 text-[10.5px] font-bold text-[#2d4a6e]">
                          For each person: {applicantProgress.done} of {applicantProgress.counted} done
                        </span>
                        {visibleApplicants.map((app) => {
                          const entryStatus =
                            app.status === "joining_later" ||
                            stepApplicantsMeta[app.id]?.status === "joining_later"
                              ? "joining_later"
                              : stepApplicantsMeta[app.id]?.status === "done"
                                ? "done"
                                : "todo";
                          return (
                            <button
                              key={`m-${app.id}`}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectStep(chapterIdx, fullStepIdx, app.id);
                              }}
                              className={`min-h-[34px] rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                                entryStatus === "done"
                                  ? "border border-[#a8d9be] bg-[#e8f5ef] text-[#15744f]"
                                  : entryStatus === "joining_later"
                                    ? "border border-slate-200 bg-slate-100 text-slate-500"
                                    : "border border-[#d0e4f7] bg-white text-[#0c1b33]"
                              }`}
                            >
                              {app.fullName || app.relation}:{" "}
                              {entryStatus === "done"
                                ? "Done"
                                : entryStatus === "joining_later"
                                  ? "Joining later"
                                  : "To do"}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {isStepLocked && (
                      <div className="mt-1.5 flex items-center">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                            accessTier === "basic"
                              ? "border-[#7ecfc6] bg-[#e7f7f5] text-[#166b62]"
                              : accessTier === "premium"
                                ? "border-[#c5b9ff] bg-[#f0ebff] text-[#4b3587]"
                                : "border-[#d8b95d] bg-[#fff4cf] text-[#7a560f]"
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

            const isPerApplicant = step.applicant_scope === "per_applicant";
            const visibleApplicants = isPerApplicant ? getApplicantsForStep(step, applicants) : [];
            const showMultiApplicant = isPerApplicant && visibleApplicants.length > 1;
            const applicantProgress = showMultiApplicant
              ? getStepApplicantProgress(step, state.stepMetadata?.[sId], applicants)
              : null;
            const stepApplicantsMeta = state.stepMetadata?.[sId]?.applicants || {};

            let borderColor = isChapter3
              ? "border-[#051738]"
              : isChapter2
                ? "border-[#520a50]"
                : "border-[#8284bf]";
            let bgColor = "bg-gradient-to-br from-white via-white/95 to-neutral-50";
            let textColor = isChapter3
              ? "text-[#051738]"
              : isChapter2
                ? "text-[#520a50]"
                : "text-[#8284bf]";
            let iconBg = "bg-white";
            let iconBorder = borderColor;
            let iconText = textColor;

            // If step is locked, keep content legible while indicating locked state
            if (isStepLocked) {
              borderColor = "border-[#d0d7e0]";
              bgColor = "bg-[#f7f8fa]";
              textColor = "text-[#8b94a5]";
              iconBg = "bg-[#e5eaef]";
              iconBorder = "border-[#c5cfd9]";
              iconText = "text-[#8b94a5]";
            } else if (isCompleted) {
              borderColor = isChapter3
                ? "border-[#051738]"
                : isChapter2
                  ? "border-[#520a50]"
                  : "border-[#8284bf]";
              bgColor = isChapter3 ? "bg-[#051738]" : isChapter2 ? "bg-[#520a50]" : "bg-[#8284bf]";
              textColor = "text-white";
              iconBg = "bg-white/20";
              iconBorder = isChapter3
                ? "border-[#b7c2d4]"
                : isChapter2
                  ? "border-[#d5abd2]"
                  : "border-[#c6c8ea]";
              iconText = "text-white";
            } else if (isCurrent) {
              borderColor = isChapter3
                ? "border-[#051738]"
                : isChapter2
                  ? "border-[#520a50]"
                  : "border-[#8284bf]";
              bgColor = "bg-white/80 backdrop-blur-sm";
              textColor = isChapter3
                ? "text-[#051738]"
                : isChapter2
                  ? "text-[#520a50]"
                  : "text-[#8284bf]";
              iconBg = "bg-white";
              iconBorder = borderColor;
              iconText = textColor;
            } else {
              borderColor = isChapter3
                ? "border-[#b7c2d4]"
                : isChapter2
                  ? "border-[#d5abd2]"
                  : "border-[#c6c8ea]";
              bgColor = "bg-white";
              textColor = isChapter3
                ? "text-[#051738]"
                : isChapter2
                  ? "text-[#520a50]"
                  : "text-[#8284bf]";
              iconBg = "bg-white";
              iconBorder = borderColor;
              iconText = textColor;
            }

            return (
              <div
                key={sId}
                onClick={() => {
                  if (isStepLocked) {
                    const feat = lockStatus.feature || getModalFeatureForTier(lockStatus.requiredPlan!, sId);
                    setUpgradeModalFeature(feat);
                    return;
                  }
                  onSelectStep(chapterIdx, fullStepIdx);
                }}
                className={`group animate-in fade-in slide-in-from-right-2 flex cursor-pointer items-center gap-5 rounded-[13px] border-[1.5px] px-5 py-3.5 transition-all duration-500 ${borderColor} ${bgColor} relative ${
                  isCompleted
                    ? "shadow-[0_8px_32px_rgba(36,42,66,0.18),0_3px_16px_rgba(44,62,80,0.13)]"
                    : "shadow-[0_4px_20px_rgba(36,42,66,0.13),0_2px_8px_rgba(44,62,80,0.10)] hover:shadow-[0_8px_32px_rgba(36,42,66,0.18),0_3px_16px_rgba(44,62,80,0.13)]"
                } active:scale-[0.98] ${!isStepLocked && isCurrent ? (isChapter3 ? "before:bg-[#051738]" : isChapter2 ? "before:bg-[#520a50]" : "before:bg-[#8284bf]") + ' before:content-[" "] before:absolute before:inset-y-1 before:left-0 before:w-1.5 before:rounded-full' : ""} `}
                style={{ animationDelay: `${idx * 40}ms` }}
              >
                <div className="relative flex shrink-0 items-center">
                  <div
                    className={`flex items-center justify-center rounded-full border-2 text-[10px] font-bold tracking-[0.04em] transition-all ${iconBg} ${iconBorder} ${iconText} h-7 w-7 shadow-[0_1.5px_6px_rgba(36,42,66,0.10)]`}
                  >
                    {isCompleted ? "✓" : idx + 1}
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className={`text-[14px] leading-[1.3] font-semibold ${textColor}`}>
                    {step.step_name || (step as any).name}
                  </div>
                  <div
                    className={`mt-0.25 text-[11.5px] font-semibold ${isStepLocked ? "text-[#a8b5c0]" : isCompleted ? "text-white" : "text-[#23232b]"}`}
                  >
                    {step.step_short_description || ""}
                  </div>
                  {showMultiApplicant && applicantProgress && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                          isCompleted
                            ? "bg-white/20 text-white"
                            : "border border-[#d0e4f7] bg-[#f4f8fd] text-[#2d4a6e]"
                        }`}
                      >
                        For each person: {applicantProgress.done} of {applicantProgress.counted} done
                      </span>
                      {!isStepLocked &&
                        visibleApplicants.map((app) => {
                          const entryStatus =
                            app.status === "joining_later" ||
                            stepApplicantsMeta[app.id]?.status === "joining_later"
                              ? "joining_later"
                              : stepApplicantsMeta[app.id]?.status === "done"
                                ? "done"
                                : "todo";
                          return (
                            <button
                              key={app.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectStep(chapterIdx, fullStepIdx, app.id);
                              }}
                              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                                entryStatus === "done"
                                  ? "border border-[#a8d9be] bg-[#e8f5ef] text-[#15744f]"
                                  : entryStatus === "joining_later"
                                    ? "border border-slate-200 bg-slate-100 text-slate-500"
                                    : "border border-[#d0e4f7] bg-white text-[#0c1b33] hover:bg-[#eef4ff]"
                              }`}
                            >
                              {app.fullName || app.relation}:{" "}
                              {entryStatus === "done"
                                ? "Done"
                                : entryStatus === "joining_later"
                                  ? "Joining later"
                                  : "To do"}
                            </button>
                          );
                        })}
                    </div>
                  )}
                </div>
                {isStepLocked ? (
                  <div
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-[0.03em] ${
                      accessTier === "basic"
                        ? "border-[#7ecfc6] bg-[#e7f7f5] text-[#166b62]"
                        : accessTier === "premium"
                          ? "border-[#c5b9ff] bg-[#f0ebff] text-[#4b3587]"
                          : "border-[#d8b95d] bg-[#fff4cf] text-[#7a560f]"
                    }`}
                  >
                    <Lock size={10} strokeWidth={2.5} />
                    <span>{accessTierLabel}</span>
                  </div>
                ) : (
                  <ChevronRight
                    className="shrink-0 text-[#b3a6b3] opacity-30"
                    size={14}
                    strokeWidth={3}
                  />
                )}
              </div>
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
