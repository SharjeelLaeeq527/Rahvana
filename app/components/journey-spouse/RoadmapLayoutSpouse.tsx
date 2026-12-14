"use client";

import React, { useState, useEffect, Suspense } from "react";
import { RoadmapData } from "@/app/(tools)/(visa)/visa-category/[visa-journey]/components/types";
import { DashboardView } from "./DashboardView";
import { EmbeddedToolContainer } from "@/app/components/journey-engine/EmbeddedToolContainer";
import { getAppGroupItemLabel } from "@/lib/constants/journey-app-groups";
import { JourneyPlanBadge } from "@/app/components/shared/JourneyPlanBadge";
import { ChapterView } from "./ChapterView";
import { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";
import { PlanTierDevToggle } from "@/app/components/entitlements/PlanTierDevToggle";
import { getActiveStepsForStage } from "./journeyHelpers";
import { ChevronRight, ArrowLeft, Check, X, LayoutDashboard } from "lucide-react";
import { useToast } from "@/app/components/shared/ToastProvider";
import { useAuth } from "@/app/context/AuthContext";
import { useInitDocumentVault } from "@/lib/document-vault/useInitDocumentVault";

/** Lazy-load StepView (354 KB source) — only fetched when user navigates to a step */
const LazyStepView = React.lazy(() =>
  import("./StepView").then((mod) => ({ default: mod.StepView }))
);

function StepSkeleton() {
  return (
    <div className="flex-1 animate-pulse overflow-hidden p-4 sm:p-6 md:p-10">
      <div className="mb-4 h-5 w-48 max-w-full rounded bg-muted" />
      <div className="mb-3 h-8 w-full max-w-xs rounded bg-muted" />
      <div className="mb-2 h-4 w-full max-w-lg rounded bg-muted/60" />
      <div className="mb-8 h-4 w-full max-w-md rounded bg-muted/60" />
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-20 w-full rounded-xl bg-muted/60" />
        ))}
      </div>
    </div>
  );
}

interface RoadmapLayoutSpouseProps {
  data: RoadmapData;
  state: WizardState;
  actions: {
    toggleComplete: (id: string) => void;
    setCurrentStep: (idx: number | null) => void;
    setStage: (idx: number) => void;
    updateAnswers: (answers: Record<string, any>) => void;
    updateMetadata: (metadata: Record<string, any>) => void;
    resetProgress: () => Promise<void>;
  };
}

type ViewType = "dashboard" | "chapter" | "step";

export default function RoadmapLayoutSpouse({ data, state, actions }: RoadmapLayoutSpouseProps) {
  const [view, setView] = useState<ViewType>("dashboard");
  const [selectedChapterIdx, setSelectedChapterIdx] = useState<number>(0);
  const [activeToolKey, setActiveToolKey] = useState<string | null>(null);

  const [activeToolAutoCompleteStep, setActiveToolAutoCompleteStep] = useState<string | null>(null);
  const launchTool = (toolKey: string, autoCompleteStepKey?: string | null) => {
    setActiveToolAutoCompleteStep(autoCompleteStepKey ?? null);
    setActiveToolKey(toolKey);
  };
  const [journeyOverlayName, setJourneyOverlayName] = useState<string | null>(null);

  useEffect(() => {
    const handleOverlayName = (event: Event) => {
      setJourneyOverlayName((event as CustomEvent<string | null>).detail);
    };
    window.addEventListener("journey-overlay-name", handleOverlayName);
    return () => window.removeEventListener("journey-overlay-name", handleOverlayName);
  }, []);

  useEffect(() => {
    const handleLaunchTool = (event: Event) => {
      const detail = (
        event as CustomEvent<{ toolKey?: string; autoCompleteStepKey?: string | null }>
      ).detail;
      if (detail?.toolKey) {
        launchTool(detail.toolKey, detail.autoCompleteStepKey ?? null);
      }
    };
    window.addEventListener("journey-launch-tool", handleLaunchTool);
    return () => window.removeEventListener("journey-launch-tool", handleLaunchTool);
  }, []);

  const { showToast } = useToast();
  const { user } = useAuth();

  const isDevelopment = process.env.NEXT_PUBLIC_ENVIRONMENT === "development";

  // Prefetch the document vault as soon as the journey opens (on the dashboard),
  // not when the lazy StepView mounts. Keeps IR-1/CR-1 pinned to the "IR-1" vault
  // category (matching the prior hardcoded behavior) while loading documents early
  // so the step list and case-strength score render without the "Checking..." delay.
  useInitDocumentVault({
    journeyType: data.journey_type,
    backendId: state.backendId,
    metadata: state.metadata,
    userId: user?.id,
    visaCategory: "IR-1",
  });

  useEffect(() => {
    if (state.currentStage !== undefined && state.currentStage !== -1) {
      setSelectedChapterIdx(state.currentStage);
    }
  }, [state.currentStage]);

  const handleSelectChapter = (idx: number) => {
    setSelectedChapterIdx(idx);
    actions.setStage(idx);
    setView("chapter");
    actions.setCurrentStep(-1);
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  };

  const handleSelectStep = (cIdx: number, sIdx: number) => {
    const chapters = data.chapters || [];
    const targetStep = chapters[cIdx]?.steps[sIdx];
    const targetKey = targetStep?.step_key;

    // Sequential navigation guard: Step 1.1 -> Step 1.2
    if (targetKey === "step_1_2" && !state.completedSteps.has("step_1_1")) {
      showToast(
        "Please complete Step 1 (Determine Eligibility) before accessing Step 2.\n\nYour eligibility answers are used to customize the document checklist for your situation.",
        "error",
        {
          duration: 5000,
        }
      );
      return;
    }

    setSelectedChapterIdx(cIdx);
    actions.setStage(cIdx);
    actions.setCurrentStep(sIdx);
    setView("step");
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  };

  const handleBackToDashboard = () => {
    if (journeyOverlayName) {
      window.dispatchEvent(new Event("journey-overlay-close"));
    }
    setView("dashboard");
    actions.setCurrentStep(-1);
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  };

  const handleBackToChapter = () => {
    if (journeyOverlayName) {
      window.dispatchEvent(new Event("journey-overlay-close"));
    }
    setView("chapter");
    actions.setCurrentStep(-1);
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  };

  const handleBack = () => {
    if (view === "step") handleBackToChapter();
    else if (view === "chapter") handleBackToDashboard();
  };

  const isStepDone =
    view === "step" &&
    state.currentStep !== null &&
    state.currentStep !== -1 &&
    (() => {
      const chapter = data.chapters?.[state.currentStage];
      const step = chapter?.steps[state.currentStep];
      const sId = step?.step_key;
      return state.completedSteps.has(sId);
    })();

  const handleToggleComplete = () => {
    if (state.currentStep == null || state.currentStep === -1) return;
    const chapter = data.chapters?.[state.currentStage];
    const step = chapter?.steps[state.currentStep ?? 0];
    const sKey = step?.step_key;
    // if (sKey) actions.toggleComplete(sKey);
    if (sKey) {
      if (state.completedSteps.has(sKey)) return;
      actions.toggleComplete(sKey);
    }
  };

  const currentStepDisplayNum = (() => {
    if (view !== "step" || state.currentStep === null || state.currentStep === -1) return null;
    const chapter = data.chapters?.[state.currentStage];
    const step = chapter?.steps[state.currentStep ?? 0];
    const activeSteps = chapter
      ? getActiveStepsForStage(data, state.currentStage ?? 0, state.metadata, state.filingType)
      : [];
    return step
      ? activeSteps.findIndex(
          (s: any) => (s.step_key || s.id) === (step.step_key || (step as any).id)
        ) + 1
      : (state.currentStep ?? 0) + 1;
  })();

  return (
    <div className="animate-in fade-in flex min-h-screen w-full flex-col bg-background pt-16 font-sans text-foreground duration-500">
      {/* DEV ONLY (local + staging): per-journey tier toggle, real DB tier by default */}
      <PlanTierDevToggle
        journeyKey={state.journeyKey}
        realTier={state.realSubscriptionTier ?? state.subscriptionTier}
      />
      {/* Top Navigation */}
      <nav data-journey-header className="sticky top-16 z-40 flex h-[52px] shrink-0 items-center gap-3 border-b border-border bg-card/90 px-5">
        {/* Dynamic Back / Logo */}
        <div className="flex items-center gap-3">
          {(view !== "dashboard" || activeToolKey || journeyOverlayName) && (
            <button
              onClick={
                journeyOverlayName
                  ? () => window.dispatchEvent(new Event("journey-overlay-close"))
                  : activeToolKey
                    ? () => setActiveToolKey(null)
                    : handleBack
              }
              className="hover:text-primary flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border text-muted-foreground transition-all hover:bg-muted active:scale-95"
              title="Back"
            >
              <ArrowLeft size={14} strokeWidth={2.5} />
            </button>
          )}
        </div>

        {/* Breadcrumbs */}
        <ol className="breadcrumbs" aria-label="Navigation">
          <li>
            <button
              className={`breadcrumb-item ${view === "dashboard" && !activeToolKey && !journeyOverlayName ? "breadcrumb-current" : "breadcrumb-link"}`}
              onClick={
                activeToolKey
                  ? () => setActiveToolKey(null)
                  : view !== "dashboard"
                    ? handleBackToDashboard
                    : journeyOverlayName
                      ? () => window.dispatchEvent(new Event("journey-overlay-close"))
                      : undefined
              }
              disabled={view === "dashboard" && !activeToolKey && !journeyOverlayName}
            >
              <LayoutDashboard size={12} strokeWidth={3} aria-hidden="true" />
              <span className={`bc-text${view !== "dashboard" || activeToolKey || journeyOverlayName ? " bc-text--dashboard" : ""}`}>
                Dashboard
              </span>
            </button>
          </li>

          {activeToolKey && (
            <li className="breadcrumb-sep-item">
              <ChevronRight
                size={10}
                className="breadcrumb-sep"
                strokeWidth={3}
                aria-hidden="true"
              />
              {/* <span className="bc-text">{getAppGroupItemLabel(activeToolKey)}</span> */}
              <span className="breadcrumb-item breadcrumb-current">
                <span className="bc-text">
                  {activeToolKey.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                </span>
              </span>
            </li>
          )}

          {!activeToolKey && (view === "chapter" || view === "step") && (
            <li className="breadcrumb-sep-item">
              <ChevronRight
                size={10}
                className="breadcrumb-sep"
                strokeWidth={3}
                aria-hidden="true"
              />
              <button
                className={`breadcrumb-item ${view === "chapter" ? "breadcrumb-current" : "breadcrumb-link"}`}
                onClick={view === "step" ? handleBackToChapter : undefined}
                disabled={view === "chapter"}
              >
                <span className="bc-text">Ch. {selectedChapterIdx + 1}</span>
              </button>
            </li>
          )}

          {!activeToolKey && view === "step" && currentStepDisplayNum !== null && journeyOverlayName && (
            <li className="breadcrumb-sep-item">
              <ChevronRight
                size={10}
                className="breadcrumb-sep"
                strokeWidth={3}
                aria-hidden="true"
              />
              <button
                className="breadcrumb-item breadcrumb-link"
                onClick={() => window.dispatchEvent(new Event("journey-overlay-close"))}
              >
                <span className="bc-text">Step {currentStepDisplayNum}</span>
              </button>
            </li>
          )}

          {!activeToolKey && (journeyOverlayName || (view === "step" && currentStepDisplayNum !== null)) && (
            <li className="breadcrumb-sep-item">
              <ChevronRight
                size={10}
                className="breadcrumb-sep"
                strokeWidth={3}
                aria-hidden="true"
              />
              <span className="breadcrumb-item breadcrumb-current">
                <span className="bc-text">{journeyOverlayName || `Step ${currentStepDisplayNum}`}</span>
              </span>
            </li>
          )}
        </ol>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <JourneyPlanBadge tier={state.subscriptionTier} />
        </div>

        {/* Right-side toolbar */}
        <div className="nav-actions">
          {activeToolKey && (
            <button
              onClick={() => setActiveToolKey(null)}
              className="reset-btn"
              title="Close Tool and Return to Dashboard"
              aria-label="Close Tool"
            >
              <X size={14} />
            </button>
          )}
          {view === "step" && !activeToolKey && !journeyOverlayName && (
            <button
              onClick={handleToggleComplete}
              className={`complete-btn ${isStepDone ? "complete-btn--done" : "complete-btn--idle"}`}
              aria-pressed={!!isStepDone}
              title={isStepDone ? "Completed" : "Mark complete"}
            >
              <Check size={12} strokeWidth={3} aria-hidden="true" />
              <span className="complete-label complete-label--full">
                {isStepDone ? "Done" : "Complete"}
              </span>
              <span className="complete-label complete-label--short">
                {isStepDone ? "Done" : "Complete"}
              </span>
            </button>
          )}
          {/* DEV ONLY — reset button */}
          {isDevelopment && !activeToolKey && (
            <button
              onClick={async () => {
                if (
                  confirm("Are you sure you want to reset your progress? This cannot be undone.")
                ) {
                  await actions.resetProgress();
                  window.location.reload();
                }
              }}
              className="reset-btn"
              title="Reset Journey"
              aria-label="Reset progress"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </nav>

      {/* ── Main Content ── */}
      <main className="roadmap-main">
        {/* If a tool was launched from the App Group folder, render it embedded */}
        {activeToolKey ? (
          <EmbeddedToolContainer
            toolKey={activeToolKey}
            onClose={() => setActiveToolKey(null)}
            autoCompleteStepKey={activeToolAutoCompleteStep}
            onSwitchTool={(key) => launchTool(key)}
            data={data}
            state={state}
            actions={actions}
            journeyTier={state.subscriptionTier}
          />
        ) : (
          <>
            {view === "dashboard" && (
              <DashboardView
                data={data}
                state={state}
                onSelectChapter={handleSelectChapter}
                onSelectStep={handleSelectStep}
                onLaunchTool={(toolKey) => setActiveToolKey(toolKey)}
                actions={{
                  setCurrentStep: actions.setCurrentStep,
                  setStage: actions.setStage,
                  updateMetadata: actions.updateMetadata,
                }}
              />
            )}

            {view === "chapter" && (
              <ChapterView
                data={data}
                chapterIdx={selectedChapterIdx}
                state={state}
                onBack={handleBackToDashboard}
                onSelectStep={handleSelectStep}
              />
            )}

            {view === "step" && (
              <Suspense fallback={<StepSkeleton />}>
                <LazyStepView
                  data={data}
                  state={state}
                  onBack={handleBackToChapter}
                  onSelectChapter={handleSelectChapter}
                  onSelectStep={handleSelectStep}
                  onLaunchTool={launchTool}
                  actions={actions}
                />
              </Suspense>
            )}
          </>
        )}
      </main>

      {/* ── Scoped styles ── */}
      <style jsx>{`
        /* ─── Layout shell ─────────────────────────────────────── */
        .roadmap-root {
          display: flex;
          flex-direction: column;
          min-height: 100dvh;
          width: 100%;
          max-width: 100%;
          background: hsl(var(--background));
          font-family: sans-serif;
          color: hsl(var(--foreground));
          animation: fadeIn 0.4s ease both;
        }

        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(4px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        /* ─── Nav bar ──────────────────────────────────────────── */
        .roadmap-nav {
          position: sticky;
          top: 70px;
          z-index: 100;
          width: 100%;
          overflow-x: hidden;
          overflow-y: visible;
          background: hsl(var(--card));
          box-shadow:
            0 2px 16px 0 rgba(0, 0, 0, 0.08),
            0 1.5px 4px 0 rgba(0, 0, 0, 0.04);
          transition: box-shadow 0.3s;
          display: flex;
          align-items: center;
          gap: 8px;
          min-height: 44px;
          padding: 0 12px;
          box-sizing: border-box;
        }

        /* Back button slot, fixed width so breadcrumbs don't jump */
        .nav-back-slot {
          flex: 0 0 30px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .back-btn {
          width: 26px;
          height: 26px;
          border-radius: 50%;
          border: 1px solid hsl(var(--border));
          background: transparent;
          display: flex;
          align-items: center;
          justify-content: center;
          color: hsl(var(--muted-foreground));
          cursor: pointer;
          transition:
            background 0.15s,
            color 0.15s,
            transform 0.1s;
          flex-shrink: 0;
          padding: 0;
          line-height: 1;
        }
        .back-btn:hover {
          background: hsl(var(--muted));
          color: hsl(var(--primary));
        }
        .back-btn:active {
          transform: scale(0.93);
        }

        /* ─── Breadcrumbs ──────────────────────────────────────── */
        .breadcrumbs {
          display: flex;
          align-items: center;
          gap: 0;
          list-style: none;
          margin: 0;
          padding: 0;
          flex: 1 1 0;
          min-width: 0;
          overflow: hidden;
        }

        .breadcrumb-sep-item {
          display: flex;
          align-items: center;
          min-width: 0;
          overflow: hidden;
        }

        .breadcrumb-sep {
          opacity: 0.3;
          flex-shrink: 0;
          margin: 0 1px;
        }

        .breadcrumb-item {
          display: flex;
          align-items: center;
          gap: 4px;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.05em;
          color: hsl(var(--muted-foreground));
          background: transparent;
          border: none;
          padding: 3px 5px;
          border-radius: 4px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          cursor: default;
          min-width: 0;
          min-height: 24px;
          line-height: 1;
        }

        .breadcrumb-link {
          cursor: pointer;
          transition: color 0.15s;
        }
        .breadcrumb-link:hover {
          color: hsl(var(--primary));
        }

        .breadcrumb-current {
          color: hsl(var(--foreground));
        }

        /* ─── Breadcrumb label responsive tiers ────────────────── */
        .bc-text {
          display: inline;
        }

        @media (max-width: 480px) {
          .bc-text--dashboard {
            display: none;
          }
        }

        /* ─── Nav right actions ────────────────────────────────── */
        .nav-actions {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-shrink: 0;
          margin-left: auto;
          padding-right: 2px;
        }

        /* ─── Complete button ──────────────────────────────────── */
        .complete-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
          height: 26px;
          padding: 0 12px;
          border-radius: 999px;
          border: 1.5px solid;
          font-size: 10px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          cursor: pointer;
          transition: all 0.15s;
          white-space: nowrap;
          flex-shrink: 0;
          background: none;
          line-height: 1;
        }

        .complete-btn--idle {
          background: hsl(var(--card));
          border-color: hsl(var(--border));
          color: hsl(var(--foreground));
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
        }
        .complete-btn--idle:hover {
          border-color: hsl(var(--primary));
          color: hsl(var(--primary));
        }

        .complete-btn--done {
          background: rgba(16, 185, 129, 0.15);
          border-color: rgba(16, 185, 129, 0.35);
          color: rgb(16, 185, 129);
          cursor: default;
        }

        /*
          ≥560px   → full label
          480-559px → short label
          <480px   → icon only, circle
        */
        .complete-label--full {
          display: inline;
        }
        .complete-label--short {
          display: none;
        }

        @media (max-width: 559px) {
          .complete-label--full {
            display: none;
          }
          .complete-label--short {
            display: inline;
          }
        }

        @media (max-width: 479px) {
          .complete-label--short {
            display: inline;
          }
          .complete-btn {
            width: auto;
            padding: 0 10px;
            border-radius: 999px;
          }
        }

        /* ─── Reset button ─────────────────────────────────────── */
        .reset-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 26px;
          height: 26px;
          padding: 0;
          border: none;
          background: transparent;
          border-radius: 50%;
          color: hsl(var(--muted-foreground) / 0.5);
          cursor: pointer;
          transition:
            background 0.15s,
            color 0.15s;
          flex-shrink: 0;
          line-height: 1;
        }
        .reset-btn:hover {
          background: hsl(var(--destructive) / 0.15);
          color: hsl(var(--destructive));
        }

        /* ─── Main content ─────────────────────────────────────── */
        .roadmap-main {
          flex: 1;
          display: flex;
          flex-direction: column;
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
          /* A tool wider than a phone screen must never make the whole page scroll sideways. */
          min-width: 0;
          overflow-x: clip;
        }

        .roadmap-main > * {
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
        }
      `}</style>
    </div>
  );
}
