"use client";

import { JOURNEY_VIEW_TOP } from "@/app/components/journey-engine/viewSpacing";
import React, { useState, useEffect } from "react";
import { AlertTriangle, ChevronRight, CheckCircle2, XCircle, Info, Circle } from "lucide-react";
import { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";
import { QuestSuiteV3, QuestDataV3 } from "./types";
import { EligibilityRiskBanner } from "./components/EligibilityRiskBanner";
import { FloatingSidePanel } from "./components/FloatingSidePanel";
import { CompanionToolCard } from "./components/CompanionToolCard";
import { E, msg } from "@/lib/errors";
import { getBaseVisaCategory } from "@/lib/candidate/visaCategory";
import {
  nextVisibleQuestScreen,
  previousVisibleQuestScreen,
  pruneHiddenQuestAnswers,
  questResultFromOutcomes,
  visibleQuestScreenIndexes,
} from "@/lib/journey/questScreens";

interface QuestRendererProps {
  quest: QuestSuiteV3;
  onComplete: () => void;
  state: WizardState;
  actions: {
    updateAnswers: (
      answers: Record<string, Record<string, Record<string, string | string[]>>>
    ) => void;
    updateMetadata: (data: Record<string, unknown>) => void;
  };
  isChapter1?: boolean;
  isChapter2?: boolean;
  isChapter3?: boolean;
  /** Visa journey type (e.g. "IR5") — routes eligibility alerts to the right detector. */
  journeyType?: string;
  /** Opens a toolbox tool; enables a quest's `companion_tool` card on its result screen. */
  onLaunchTool?: (componentKey: string) => void;
}

export function QuestRenderer({
  quest: suite,
  onComplete,
  state,
  actions,
  isChapter1 = false,
  isChapter2 = false,
  isChapter3 = false,
  journeyType,
  onLaunchTool,
}: QuestRendererProps) {
  // Six "Not started" pills on an untouched list say nothing the open circles do not.
  const isF1 = getBaseVisaCategory(journeyType) === "F-1 Student Visa";
  const [activeQuestId, setActiveQuestId] = useState<string | null>(null);
  const [currentScreenIdx, setCurrentScreenIdx] = useState(0);

  const suiteId = (suite as any).id || (suite as any).step_key;

  // Answers key in metadata — used to persist across refreshes
  const metaAnswersKey = `questAnswers_${suiteId}`;

  const [suiteAnswers, setSuiteAnswers] = useState<
    Record<string, Record<string, string | string[]>>
  >(
    // Prefer in-memory answers, fall back to metadata (backend-persisted)
    (state.answers?.[suiteId] as Record<string, Record<string, string | string[]>>) ||
      (state.metadata?.[metaAnswersKey] as Record<string, Record<string, string | string[]>>) ||
      {}
  );
  const [questResults, setQuestResults] = useState<
    Record<string, { state: string; title: string; body: string }>
  >(
    (state.metadata?.questResults as Record<
      string,
      { state: string; title: string; body: string }
    >) || {}
  );
  const [showHint, setShowHint] = useState(false);
  const [tempAnswers, setTempAnswers] = useState<Record<string, string | string[]>>({});
  const [view, setView] = useState<"landing" | "quest" | "result">("landing");

  useEffect(() => {
    if (state.metadata?.questResults) {
      setQuestResults((prev) => ({ ...state.metadata.questResults, ...prev }));
    }
  }, [state.metadata?.questResults]);

  // Sync persisted answers into local state once backend data arrives
  useEffect(() => {
    const persisted = state.metadata?.[metaAnswersKey] as
      Record<string, Record<string, string | string[]>> | undefined;
    if (persisted && Object.keys(persisted).length > 0) {
      setSuiteAnswers((prev) => (Object.keys(prev).length === 0 ? persisted : prev));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.metadata?.[metaAnswersKey]]);

  const activeQuest: QuestDataV3 | undefined = suite.quests.find((q) => q.id === activeQuestId);

  useEffect(() => {
    if (Object.keys(questResults).length > 0) {
      actions.updateMetadata({ questResults });
    }
  }, [questResults, actions]);

  const handleStartQuest = (id: string) => {
    const quest = suite.quests.find((q) => q.id === id);
    const saved = suiteAnswers[id] || {};
    setActiveQuestId(id);
    setCurrentScreenIdx(quest ? (visibleQuestScreenIndexes(quest.screens, saved)[0] ?? 0) : 0);
    setTempAnswers(saved);
    setShowHint(false);
    setView("quest");
  };

  const handleOptionSelect = (screenId: string, value: string, type: "single" | "multi") => {
    if (type === "multi") {
      const current = (tempAnswers[screenId] as string[]) || [];
      const updated = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      setTempAnswers((prev) => ({ ...prev, [screenId]: updated }));
    } else {
      setTempAnswers((prev) => ({ ...prev, [screenId]: value }));
    }
  };

  const evaluateLogic = (logicStr: string, answers: Record<string, string | string[]>) => {
    try {
      const fn = new Function("answers", `return ${logicStr}`);
      return fn(answers);
    } catch (e) {
      console.error("Logic evaluation error:", e);
      return {
        state: "review",
        title: msg(E.TOOL_LOGIC_EVALUATION_FAILED),
        body: msg(E.TOOL_LOGIC_EVALUATION_FAILED),
      };
    }
  };

  const handleNext = () => {
    if (!activeQuest) return;
    const screen = activeQuest.screens[currentScreenIdx];
    const val = tempAnswers[screen.id];

    if (screen.type === "single") {
      const opt = screen.options.find((o) => o.value === val);
      if (opt?.outcome === "stop" || opt?.outcome === "pass_direct") {
        handleFinishQuest();
        return;
      }
    }

    // Screens with `show_if` are skipped when they do not apply to the answers so far.
    const next = nextVisibleQuestScreen(activeQuest.screens, tempAnswers, currentScreenIdx);
    if (next !== null) {
      setCurrentScreenIdx(next);
      setShowHint(false);
    } else {
      handleFinishQuest();
    }
  };

  const handleFinishQuest = () => {
    if (!activeQuest) return;
    // Drop answers left on screens that no longer apply (e.g. the user went back and changed
    // the relationship type), so they cannot decide the result or be saved.
    const questAnswers = pruneHiddenQuestAnswers(activeQuest.screens, tempAnswers) as Record<
      string,
      string | string[]
    >;
    const finalAnswers = { ...suiteAnswers, [activeQuest.id]: questAnswers };
    setSuiteAnswers(finalAnswers);
    setTempAnswers(questAnswers);
    actions.updateAnswers({ [suite.id]: finalAnswers });
    // Persist answers to backend so risk flags survive page refresh
    const updates: Record<string, unknown> = { [metaAnswersKey]: finalAnswers };
    // IR-2 / CR-2 only: their q2s2 is the child's age band. Other categories use q2s2 for
    // something else (IR-5 petitioner age, F-4 birth to married parents) and must not write it.
    const base = getBaseVisaCategory(journeyType);
    const ageBand = (finalAnswers as any)?.q2?.q2s2;
    if ((base === "IR-2" || base === "CR-2") && ageBand && typeof ageBand === "string") {
      updates.childAgeBand = ageBand;
    }
    actions.updateMetadata(updates);

    const logic = (activeQuest as any).result_logic || (activeQuest as any).resultLogic;
    const allAnswers = {
      ...(suiteAnswers["q2"] || {}),
      ...(suiteAnswers["q1"] || {}),
      ...questAnswers,
    };

    // F-1 quests carry no result_logic: their options' outcomes decide the result.
    const result = logic
      ? evaluateLogic(logic, allAnswers)
      : questResultFromOutcomes(activeQuest.screens, questAnswers);

    setQuestResults((prev) => {
      const next = { ...prev, [activeQuest.id]: result };
      return next;
    });

    setView("result");
  };

  const getStatusMeta = (id: string, iconSize = 14) => {
    const res = questResults[id] || (state.metadata?.questResults as any)?.[id];
    if (!res)
      return {
        label: "Not started",
        color: "text-muted-foreground",
        icon: <Circle size={iconSize} className="opacity-40" />,
        bg: "bg-card",
        border: "border-border",
        btnSolid: "bg-primary text-primary-foreground hover:bg-primary/90",
        btnOutline:
          "bg-card text-muted-foreground border-border hover:border-primary hover:text-primary",
      };

    switch (res.state) {
      case "pass":
        return {
          label: "Passed",
          color: "text-primary",
          icon: <CheckCircle2 size={iconSize} />,
          bg: "bg-primary/10",
          border: "border-primary/20",
          btnSolid: "bg-primary text-primary-foreground hover:bg-primary/90",
          btnOutline: "bg-card text-primary border border-primary hover:bg-primary/5",
        };
      case "caution":
        return {
          label: "Caution",
          color: "text-amber-700 dark:text-amber-300",
          icon: <AlertTriangle size={iconSize} />,
          bg: "bg-amber-50 dark:bg-amber-950/40",
          border: "border-amber-500/50",
          btnSolid: "bg-amber-600 text-white border border-amber-600",
          btnOutline: "bg-amber-50 text-amber-700 border border-amber-500/50 hover:bg-amber-500/10 dark:bg-amber-950/40 dark:text-amber-300",
        };
      case "review":
        return {
          label: "Review",
          color: "text-orange-600 dark:text-orange-400",
          icon: <Info size={iconSize} />,
          bg: "bg-orange-50 dark:bg-orange-950/40",
          border: "border-orange-200/50 dark:border-orange-800/50",
          btnSolid: "bg-orange-600 text-white hover:bg-orange-700",
          btnOutline: "bg-card text-orange-600 border border-orange-600 hover:bg-orange-50 dark:text-orange-400 dark:hover:bg-orange-950/30",
        };
      case "stop":
        return {
          label: "Blocked",
          color: "text-destructive",
          icon: <XCircle size={iconSize} />,
          bg: "bg-destructive/10",
          border: "border-destructive/30",
          btnSolid: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
          btnOutline: "bg-card text-destructive border border-destructive hover:bg-destructive/10",
        };
      default:
        return {
          label: "Completed",
          color: "text-primary",
          icon: <CheckCircle2 size={iconSize} />,
          bg: "bg-primary/10",
          border: "border-border",
          btnSolid: "bg-primary text-primary-foreground hover:bg-primary/90",
          btnOutline: "bg-card text-primary border border-primary hover:bg-primary/5",
        };
    }
  };

  // ─── LANDING VIEW ──────────────────────────────────────────────────────────
  if (view === "landing") {
    const completedCount = Object.keys(questResults).length;
    const progressPct = (completedCount / suite.quests.length) * 100;

    return (
      <div className={`animate-in fade-in mx-auto flex w-full max-w-[680px] flex-col px-4 pb-10 duration-500 sm:px-6 md:px-8 ${JOURNEY_VIEW_TOP}`}>
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <h1 className="mt-4 mb-2 text-[clamp(28px,4vw,36px)] leading-[1.15] font-bold tracking-tight break-words text-foreground">
            {suite.title}
          </h1>
          <p
            className={`text-sm leading-relaxed sm:text-base ${
              isChapter1
                ? "text-[var(--rv-ch1-accent)]"
                : isChapter2
                  ? "text-[var(--rv-ch2-accent)]"
                  : "text-[var(--rv-ch3-accent)]"
            }`}
          >
            {suite.subtitle}
          </p>
        </div>

        {/* Progress bar */}
        <div className="mb-6 sm:mb-8">
          <div
            className={`h-[5px] w-full overflow-hidden rounded-full ${
              isChapter1
                ? "bg-[var(--rv-ch1-chip-bg)]"
                : isChapter2
                  ? "bg-[var(--rv-ch2-chip-bg)]"
                  : isChapter3
                    ? "bg-[var(--rv-ch3-chip-bg)]"
                    : "bg-primary/30"
            }`}
          >
            <div
              className={`h-full rounded-full transition-all duration-1000 ease-out ${
                isChapter1
                  ? "bg-[var(--rv-ch1)]"
                  : isChapter2
                    ? "bg-[var(--rv-ch2)] dark:bg-purple-800"
                    : isChapter3
                      ? "bg-[var(--rv-ch3-accent)] dark:bg-blue-950"
                      : "bg-primary"
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Quest cards */}
        <div className="flex flex-col gap-2.5">
          {suite.quests.map((q) => {
            const meta = getStatusMeta(q.id);

            let statusTheme = {
              bg: "bg-card",
              border: "border-border",
              iconBg: "bg-muted",
              iconBorder: "border-border",
              iconText: "text-muted-foreground",
              badge: "bg-muted border-border text-muted-foreground",
            };

            if (meta.label === "Passed" || meta.label === "Completed") {
              statusTheme = {
                bg: "bg-emerald-50/70 dark:bg-emerald-950/30",
                border: "border-emerald-300/70 dark:border-emerald-800/50",
                iconBg: "bg-emerald-100 dark:bg-emerald-900/50",
                iconBorder: "border-emerald-300/70 dark:border-emerald-800/50",
                iconText: "text-emerald-700 dark:text-emerald-300",
                badge: "bg-emerald-100 text-emerald-800 border-emerald-300/70 shadow-sm dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800/50",
              };
            } else if (meta.label === "Caution") {
              statusTheme = {
                bg: "bg-amber-50/70 dark:bg-amber-950/30",
                border: "border-amber-400/60 dark:border-amber-800/50",
                iconBg: "bg-amber-100/70 dark:bg-amber-900/40",
                iconBorder: "border-amber-400/60 dark:border-amber-800/50",
                iconText: "text-amber-700 dark:text-amber-300",
                badge: "bg-amber-100/70 text-amber-800 border-amber-400/60 shadow-sm dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800/50",
              };
            } else if (meta.label === "Review") {
              statusTheme = {
                bg: "bg-orange-50/70 dark:bg-orange-950/30",
                border: "border-orange-300/70 dark:border-orange-800/50",
                iconBg: "bg-orange-100 dark:bg-orange-900/40",
                iconBorder: "border-orange-300/70 dark:border-orange-800/50",
                iconText: "text-orange-700 dark:text-orange-300",
                badge: "bg-orange-100 text-orange-800 border-orange-300/70 shadow-sm dark:bg-orange-950/50 dark:text-orange-200 dark:border-orange-800/50",
              };
            } else if (meta.label === "Blocked") {
              statusTheme = {
                bg: "bg-red-50/70 dark:bg-red-950/30",
                border: "border-red-300/70 dark:border-red-800/50",
                iconBg: "bg-red-100 dark:bg-red-900/40",
                iconBorder: "border-red-300/70 dark:border-red-800/50",
                iconText: "text-red-700 dark:text-red-300",
                badge: "bg-red-100 text-red-800 border-red-300/70 shadow-sm dark:bg-red-950/50 dark:text-red-200 dark:border-red-800/50",
              };
            }

            return (
              <button
                key={q.id}
                onClick={() => handleStartQuest(q.id)}
                className={`group flex w-full items-center gap-3 rounded-[14px] border-[1.5px] px-4 py-4 text-left shadow-[0_2px_12px_rgba(52,6,6,0.08),0_1px_3px_rgba(52,6,6,0.04)] transition-all hover:-translate-y-px hover:border-primary/50 hover:shadow-[0_8px_32px_rgba(52,6,6,0.12),0_2px_8px_rgba(52,6,6,0.06)] active:translate-y-0 sm:gap-4 sm:px-5 ${statusTheme.bg} ${statusTheme.border}`}
              >
                {/* Icon */}
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border sm:h-10 sm:w-10 ${statusTheme.iconBg} ${statusTheme.iconBorder}`}
                >
                  {["Passed", "Completed"].includes(meta.label) ? (
                    <CheckCircle2 className={`h-4 w-4 sm:h-5 sm:w-5 ${statusTheme.iconText}`} />
                  ) : (
                    <Circle className={`h-4 w-4 sm:h-5 sm:w-5 ${statusTheme.iconText}`} />
                  )}
                </div>

                {/* Text — allow wrapping on small screens */}
                <div className="min-w-0 flex-1">
                  <h3
                    className={`text-sm leading-snug font-semibold break-words sm:text-[15px] ${
                      isChapter1
                        ? "text-[var(--rv-ch1-accent)]"
                        : isChapter2
                          ? "text-[var(--rv-ch2-accent)]"
                          : "text-[var(--rv-ch3-accent)]"
                    }`}
                  >
                    {q.title}
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed break-words sm:text-[13px] text-muted-foreground">
                    {q.subtitle}
                  </p>
                </div>

                {/* Badge — hidden on xs, visible from sm */}
                {!(isF1 && meta.label === "Not started") && (
                <div
                  className={`hidden shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold whitespace-nowrap sm:flex sm:text-[12px] ${statusTheme.badge}`}
                >
                  <span className="leading-none">{meta.icon}</span>
                  {meta.label}
                </div>
                )}

                {/* xs-only: just the icon */}
                <div className={`flex shrink-0 sm:hidden ${meta.color}`}>{meta.icon}</div>
              </button>
            );
          })}
        </div>

        {/* Risk advisories — eligibility-suite only
            Fixed right-side panel at xl, inline below xl */}
        {suiteId === "eligibility-suite" && (
          <>
            {/* Reusable floating panel — auto fades when footer enters viewport */}
            <FloatingSidePanel>
              <EligibilityRiskBanner
                answers={
                  Object.keys(suiteAnswers).length > 0
                    ? suiteAnswers
                    : ((state.metadata?.[metaAnswersKey] as any) ?? suiteAnswers)
                }
                journeyType={journeyType}
                compact={true}
              />
            </FloatingSidePanel>

            {/* Inline below content on smaller screens */}
            <div className="xl:hidden">
              <EligibilityRiskBanner
                answers={
                  Object.keys(suiteAnswers).length > 0
                    ? suiteAnswers
                    : ((state.metadata?.[metaAnswersKey] as any) ?? suiteAnswers)
                }
                journeyType={journeyType}
              />
            </div>
          </>
        )}

        {/* Disclaimer */}
        <div
          className={`mt-10 rounded-[9px] px-4 py-3.5 text-center text-[11px] leading-relaxed sm:mt-12 sm:text-[12px] ${
            isChapter1
              ? "bg-[var(--rv-ch1-chip-bg)] text-[var(--rv-ch1-chip-text)]"
              : isChapter2
                ? "bg-[var(--rv-ch2-chip-bg)] text-[var(--rv-ch2-chip-text)]"
                : "bg-[var(--rv-ch3-chip-bg)] text-[var(--rv-ch3-chip-text)]"
          }`}
        >
          Rahvana provides structured guidance only. This is not legal advice.
          <br className="hidden sm:block" /> Consult a licensed immigration attorney for
          case-specific decisions.
        </div>
      </div>
    );
  }

  // ─── RESULT VIEW ───────────────────────────────────────────────────────────
  if (view === "result" && activeQuest) {
    const result =
      questResults[activeQuest.id] || (state.metadata?.questResults as any)?.[activeQuest.id];
    const meta = getStatusMeta(activeQuest.id, 36);

    return (
      <div className={`animate-in zoom-in-95 fade-in mx-auto flex min-h-0 w-full max-w-[600px] flex-col items-center justify-center px-4 pb-4 duration-500 sm:px-6 sm:pb-6 ${JOURNEY_VIEW_TOP}`}>
        <div className="w-full text-center">
          <div
            className={`h-14 w-14 rounded-full sm:h-20 sm:w-20 ${meta.bg} ${meta.color} mx-auto mb-4 flex items-center justify-center border border-current/10 text-2xl sm:mb-6 sm:text-3xl`}
          >
            {meta.icon}
          </div>
          <div
            className={`inline-block rounded-full px-3.5 py-1 ${meta.bg} ${meta.color} mb-3 border border-current/20 text-[10px] font-bold tracking-[0.15em] uppercase sm:mb-5`}
          >
            {meta.label}
          </div>
          <h2
            className={`mb-2.5 text-xl tracking-tight break-words italic sm:mb-4 sm:text-3xl md:text-4xl ${
              isChapter1
                ? "text-[var(--rv-ch1-accent)]"
                : isChapter2
                  ? "text-[var(--rv-ch2-accent)]"
                  : "text-[var(--rv-ch3-accent)]"
            }`}
          >
            {result?.title || "Evaluating Result..."}
          </h2>
          <p className="mx-auto mb-5 max-w-[400px] text-[13px] leading-relaxed sm:mb-8 sm:text-[15px] text-muted-foreground">
            {result?.body || "Please wait while we calculate your status."}
          </p>
          {activeQuest.companion_tool &&
            onLaunchTool &&
            result?.state &&
            (!activeQuest.companion_tool.show_when ||
              activeQuest.companion_tool.show_when.includes(
                result.state as "pass" | "caution" | "review" | "stop"
              )) && (
              <CompanionToolCard
                config={activeQuest.companion_tool}
                onLaunch={onLaunchTool}
                className="mb-5 sm:mb-8"
              />
            )}
          <div className="mx-auto flex w-full max-w-[280px] flex-col gap-2.5 sm:gap-3">
            <button
              onClick={() => setView("landing")}
              className={`w-full rounded-[16px] px-6 py-3 text-[14px] font-bold shadow-md transition-all active:scale-95 sm:py-3.5 sm:text-[15px] ${meta.btnSolid}`}
            >
              Back to Overview
            </button>
            <button
              onClick={() => setView("quest")}
              className={`w-full rounded-[16px] px-6 py-3 text-[13px] font-medium transition-all sm:py-3.5 sm:text-[14px] ${meta.btnOutline}`}
            >
              Review my answers
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─── QUEST VIEW ────────────────────────────────────────────────────────────
  if (view === "quest" && activeQuest) {
    const screen = activeQuest.screens[currentScreenIdx];
    // Progress counts only the screens that apply to the answers so far.
    const visibleIdxs = visibleQuestScreenIndexes(activeQuest.screens, tempAnswers);
    const visiblePos = visibleIdxs.indexOf(currentScreenIdx);
    const progressTotal = Math.max(visibleIdxs.length, 1);
    const progressIdx = visiblePos >= 0 ? visiblePos + 1 : currentScreenIdx + 1;
    const progressPct = Math.min(100, (progressIdx / progressTotal) * 100);
    const isLastScreen =
      nextVisibleQuestScreen(activeQuest.screens, tempAnswers, currentScreenIdx) === null;
    const prevScreenIdx = previousVisibleQuestScreen(
      activeQuest.screens,
      tempAnswers,
      currentScreenIdx
    );
    const isAnswered =
      tempAnswers[screen.id] &&
      (Array.isArray(tempAnswers[screen.id])
        ? (tempAnswers[screen.id] as string[]).length > 0
        : true);

    const accentColor = isChapter1
      ? {
          bar: "bg-[var(--rv-ch1)]",
          barBg: "bg-[var(--rv-ch1-chip-bg)]",
          border: "border-[var(--rv-ch1-chip-border)]",
          closeBg: "bg-[var(--rv-ch1-chip-bg)] hover:opacity-80",
          closeStroke: "stroke-[var(--rv-ch1-accent)]",
          label: "text-[var(--rv-ch1-accent)]",
          btn: "bg-[var(--rv-ch1)] text-white hover:opacity-90",
        }
      : isChapter2
        ? {
            bar: "bg-[var(--rv-ch2)] dark:bg-purple-800",
            barBg: "bg-[var(--rv-ch2-chip-bg)]",
            border: "border-[var(--rv-ch2-accent)]",
            closeBg: "bg-[var(--rv-ch2-chip-bg)] hover:opacity-80",
            closeStroke: "stroke-[var(--rv-ch2-accent)]",
            label: "text-[var(--rv-ch2-accent)]",
            btn: "bg-[var(--rv-ch2)] dark:bg-purple-800 text-white hover:opacity-90",
          }
        : {
            bar: "bg-[var(--rv-ch3-accent)] dark:bg-blue-950",
            barBg: "bg-[var(--rv-ch3-chip-bg)]",
            border: "border-[var(--rv-ch3-accent)]",
            closeBg: "bg-[var(--rv-ch3-chip-bg)] hover:opacity-80",
            closeStroke: "stroke-[var(--rv-ch3-accent)]",
            label: "text-[var(--rv-ch3-accent)]",
            btn: "bg-[var(--rv-ch3-accent)] dark:bg-blue-950 text-white hover:opacity-90",
          };

    return (
      <div className="animate-in slide-in-from-right-4 fade-in flex w-full flex-col duration-500">
        {/* Topbar */}
        <div
          className="sticky top-0 z-10 flex h-12 shrink-0 items-center gap-3 border-b border-border bg-card/95 px-3 backdrop-blur-sm sm:h-14 sm:gap-4 sm:px-6"
        >
          <button
            onClick={() => setView("landing")}
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors sm:h-8 sm:w-8 ${accentColor.closeBg}`}
            aria-label="Close quest"
          >
            <svg
              viewBox="0 0 24 24"
              className={`h-3.5 w-3.5 shrink-0 fill-none stroke-2 sm:h-4 sm:w-4 ${accentColor.closeStroke}`}
              style={{ strokeLinecap: "round" } as React.CSSProperties}
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>

          <div className={`mx-auto h-1.5 w-full max-w-[560px] flex-1 overflow-hidden rounded-full ${accentColor.barBg}`}>
            <div
              className={`h-full rounded-full transition-all duration-300 ease-out ${accentColor.bar}`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <span
            className={`min-w-[36px] shrink-0 text-right text-[12px] font-semibold whitespace-nowrap tabular-nums ${accentColor.label}`}
          >
            {progressIdx} / {progressTotal}
          </span>
        </div>

        {/* Quest body */}
        <div className={`flex flex-1 flex-col items-center overflow-y-auto px-4 pb-8 sm:px-6 sm:pb-12 ${JOURNEY_VIEW_TOP}`}>
          <div className="flex w-full max-w-[560px] flex-col">
            {/* Quest label */}
            <div
              className={`mb-4 text-[11px] font-semibold tracking-widest uppercase sm:mb-5 ${accentColor.label}`}
            >
              {activeQuest.title}
            </div>

            {/* Question */}
            <h2
              className={`mb-2 text-xl leading-snug break-words sm:text-2xl md:text-[28px] ${
                isChapter1
                  ? "text-[var(--rv-ch1-accent)]"
                  : isChapter2
                    ? "text-[var(--rv-ch2-accent)]"
                    : "text-[var(--rv-ch3-accent)]"
              }`}
            >
              {screen.question}
            </h2>

            {screen.helper && (
              <p className="mb-5 text-sm leading-relaxed sm:mb-7 sm:text-[14px] text-muted-foreground">
                {screen.helper}
              </p>
            )}

            {/* Hint */}
            {screen.hint && (
              <div className="mt-2 mb-6 sm:mb-8">
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className={`flex items-center gap-2 text-[14px] font-bold transition-opacity select-none ${
                    isChapter1 ? "text-[var(--rv-ch1-accent)] hover:opacity-80" : "text-primary hover:opacity-80"
                  }`}
                  aria-expanded={showHint}
                  aria-controls={`hint-panel-${screen.id}`}
                >
                  <span
                    className={`transition-transform duration-300 ${showHint ? "rotate-0" : "-rotate-90"}`}
                  >
                    <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                      <path
                        d="M6 8L10 12L14 8"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <span>Examples</span>
                </button>
                {showHint && (
                  <div
                    id={`hint-panel-${screen.id}`}
                    className={`animate-in slide-in-from-top-2 mt-4 rounded-[16px] border p-4 duration-300 sm:p-5 ${
                      isChapter1
                        ? "border-[var(--rv-ch1-chip-border)] bg-[var(--rv-ch1-chip-bg)]"
                        : isChapter2
                          ? "border-[var(--rv-ch2-chip-border)] bg-[var(--rv-ch2-chip-bg)]"
                          : "border-[var(--rv-ch3-chip-border)] bg-[var(--rv-ch3-chip-bg)]"
                    }`}
                  >
                    {screen.hint.intro && (
                      <p
                        className={`mb-2 text-[13px] font-bold ${
                          isChapter1
                            ? "text-[var(--rv-ch1-accent)]"
                            : isChapter2
                              ? "text-[var(--rv-ch2-accent)]"
                              : "text-[var(--rv-ch3-accent)]"
                        }`}
                      >
                        {screen.hint.intro}
                      </p>
                    )}
                    <ul className="space-y-2">
                      {screen.hint.items.map((it: string, i: number) => (
                        <li
                          key={i}
                          className="flex gap-2 text-[13px] leading-relaxed sm:text-[13.5px] text-foreground/80"
                        >
                          <span className={`${isChapter1 ? "text-[var(--rv-ch1-accent)]" : "text-primary"} mt-1`}>
                            •
                          </span>
                          <span>{it}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Options */}
            <div className="mb-6 flex flex-col gap-2.5">
              {screen.options.map((opt: any) => {
                const val = tempAnswers[screen.id];
                const isSelected =
                  screen.type === "multi"
                    ? ((val as string[]) || []).includes(opt.value)
                    : val === opt.value;

                const selectedCls = isChapter1
                  ? "border-[var(--rv-ch1-accent)] bg-[var(--rv-ch1-chip-bg)] shadow-[0_0_0_3px_rgba(130,132,191,0.10)]"
                  : isChapter2
                    ? "border-[var(--rv-ch2-accent)] bg-[var(--rv-ch2-chip-bg)] shadow-[0_0_0_3px_rgba(82,10,80,0.10)]"
                    : isChapter3
                      ? "border-[var(--rv-ch3-accent)] bg-[var(--rv-ch3-chip-bg)] shadow-[0_0_0_3px_rgba(5,23,56,0.10)]"
                      : "border-primary bg-primary/5 shadow-[0_0_0_3px_rgba(59,125,216,0.12)]";

                const defaultCls = isChapter1
                  ? "border-[var(--rv-ch1-chip-border)] bg-card hover:border-[var(--rv-ch1-accent)] hover:bg-[var(--rv-ch1-chip-bg)]"
                  : isChapter2
                    ? "border-[var(--rv-ch2-chip-border)] bg-card hover:border-[var(--rv-ch2-accent)] hover:bg-[var(--rv-ch2-chip-bg)]"
                    : isChapter3
                      ? "border-[var(--rv-ch3-chip-border)] bg-card hover:border-[var(--rv-ch3-accent)] hover:bg-[var(--rv-ch3-chip-bg)]"
                      : "border-border bg-card hover:border-primary hover:bg-primary/5";

                const radioCls = isSelected
                  ? isChapter1
                    ? "border-[var(--rv-ch1-accent)] bg-[var(--rv-ch1)]"
                    : isChapter2
                      ? "border-[var(--rv-ch2-accent)] bg-[var(--rv-ch2)] dark:bg-purple-800"
                      : isChapter3
                        ? "border-[var(--rv-ch3-accent)] bg-[var(--rv-ch3-accent)] dark:bg-blue-950"
                        : "border-primary bg-primary"
                  : isChapter1
                    ? "border-[var(--rv-ch1-chip-border)] bg-card"
                    : isChapter2
                      ? "border-[var(--rv-ch2-chip-border)] bg-card"
                      : isChapter3
                        ? "border-[var(--rv-ch3-chip-border)] bg-card"
                        : "border-border bg-card";

                const labelCls = isSelected
                  ? isChapter1
                    ? "text-[var(--rv-ch1-accent)]"
                    : isChapter2
                      ? "text-[var(--rv-ch2-accent)]"
                      : "text-[var(--rv-ch3-accent)]"
                  : "text-foreground";

                return (
                  <button
                    key={opt.value}
                    onClick={() => handleOptionSelect(screen.id, opt.value, screen.type)}
                    className={`flex w-full items-start gap-3 rounded-[14px] border-[1.5px] px-4 py-3.5 text-left transition-all duration-200 sm:px-5 sm:py-4 ${isSelected ? selectedCls : defaultCls}`}
                  >
                    <div
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-all ${radioCls}`}
                    >
                      {isSelected && (
                        <div className="animate-in zoom-in-50 h-2 w-2 rounded-full bg-zinc-50" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm leading-snug font-medium break-words sm:text-[15px] ${labelCls}`}
                      >
                        {opt.label}
                      </div>
                      {opt.sub && (
                        <div className="mt-0.5 text-xs leading-relaxed break-words sm:text-[13px] text-muted-foreground">
                          {opt.sub}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Navigation */}
            <div className="mt-auto flex flex-col gap-3 pt-4 sm:pt-6">
              <button
                disabled={!isAnswered}
                onClick={handleNext}
                className={`group flex w-full items-center justify-center gap-2 rounded-lg py-3 text-[15px] font-bold shadow-lg transition-all disabled:cursor-not-allowed disabled:opacity-30 sm:py-3.5 sm:text-[16px] ${accentColor.btn}`}
              >
                {isLastScreen ? "Get Results" : "Continue"}
                <ChevronRight
                  size={18}
                  className="transition-transform group-hover:translate-x-1"
                />
              </button>
              {prevScreenIdx !== null && (
                <button
                  onClick={() => setCurrentScreenIdx(prevScreenIdx)}
                  className={`w-full py-3 text-[13px] font-medium transition-all sm:text-[14px] ${accentColor.label} opacity-70 hover:opacity-100`}
                >
                  ← Previous
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
