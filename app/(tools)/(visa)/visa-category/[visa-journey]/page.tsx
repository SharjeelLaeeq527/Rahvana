"use client";

import React, { useState, useEffect } from "react";
import { JourneyDetailPage } from "../components/journey-detail";
import { isJourneySlug } from "../data/journeys";

// ── Static JSON imports — zero runtime network cost ───────────────────────────
// IR-1 is 314 KB of JSON, so we import it statically as it is the primary
// journey. Other journeys remain dynamic since they are rarely used.
import ir1Data from "@/data/visa-category/ir-1.json";
import ir5Data from "@/data/visa-category/ir-5.json";
import ir2Data from "@/data/visa-category/ir-2.json";
import f4Data from "@/data/visa-category/f-4.json";
import f1Data from "@/data/visa-category/f-1.json";
import germanyData from "@/data/visa-category/germany-student-journey.json";

const JOURNEY_DATA_MAP: Record<string, any> = {
  "ir-1": ir1Data,
  "ir-5": ir5Data,
  "ir-2": ir2Data,
  "f-4": f4Data,
  "f-1": f1Data,
  "germany-student-journey": germanyData,
};

/** Journey URL slug -> data key (and category). Keep in sync with JourneyEnvironmentContext. */
const JOURNEY_SLUG_TO_DATA_KEY: Record<string, string> = {
  "ir1-journey": "ir-1",
  "ir5-journey": "ir-5",
  "ir2-journey": "ir-2",
  "f4-journey": "f-4",
  "f1-journey": "f-1",
  "germany-student": "germany-student-journey",
};

function resolveJourneyData(visaJourney: string): any | null {
  if (!visaJourney) return null;
  const norm = String(visaJourney)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  if (norm.startsWith("ir5")) return ir5Data;
  if (norm.startsWith("f4")) return f4Data;
  // CR-2 shares the IR-2 journey (decision D1).
  if (norm.startsWith("ir2") || norm.startsWith("cr2")) return ir2Data;
  if (norm.startsWith("ir1") || norm.startsWith("cr1")) return ir1Data;
  if (norm.startsWith("f4")) return f4Data;
  if (norm.startsWith("f1")) return f1Data;
  if (norm.includes("germany")) return germanyData;
  return JOURNEY_DATA_MAP[visaJourney] ?? null;
}
import { useAuth } from "@/app/context/AuthContext";
import { useWizard, type WizardState } from "@/app/(main)/dashboard/hooks/useWizard";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { F4_ENABLED, IR2_ENABLED, IR5_ENABLED } from "@/lib/feature-flags";
import { motion } from "framer-motion";
import {
  ChevronDown,
  Save,
  ArrowRight,
  Folder,
  AlertCircle,
  FileText,
  Globe,
  Heart,
  Briefcase,
  ShieldCheck,
  Star,
  Building2,
  Activity,
  Cpu,
  BookOpen,
  Users,
  Clock,
  MapPin,
  Scale,
  type LucideIcon,
} from "lucide-react";

/** Curated icon lookup for stage cards — avoids `import * as icons` which bundles ALL 1000+ Lucide icons */
const STAGE_ICON_MAP: Record<string, LucideIcon> = {
  FileText,
  Globe,
  Heart,
  Briefcase,
  ShieldCheck,
  Star,
  Building2,
  Activity,
  Cpu,
  BookOpen,
  Users,
  Clock,
  MapPin,
  Scale,
  AlertCircle,
  ArrowRight,
  Folder,
  Save,
};
import { Loader } from "@/components/ui/spinner";
import { ConfirmationModal } from "@/app/components/shared/ConfirmationModal";
import { ProgressTree } from "./components/ProgressTree";
import { StepDetail } from "./components/StepDetail";
import { DocumentVault } from "./components/DocumentVault";
import { useLanguage } from "@/app/context/LanguageContext";
import { RoadmapData } from "./components/types";
import ScenarioSelectionModal from "./components/ScenarioSelectionModal";
import VisaCategoryTooltip from "./components/VisaCategoryToolTip";
import RoadmapLayoutSpouse from "@/app/components/journey-spouse/RoadmapLayoutSpouse";
import RoadmapLayoutEngine from "@/app/components/journey-engine/RoadmapLayoutEngine";
import { useCandidate, readLastUsedByPool } from "@/app/context/CandidateContext";
import { resolveJourneyCandidate } from "@/lib/candidate/journeyCandidateResolution";

export default function IR1JourneyPage() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const { activeCandidate, activeCandidateId, candidates, setActiveCandidateId, isRosterReady } =
    useCandidate();
  const searchParams = useSearchParams();
  const candidateIdFromUrl = searchParams?.get("candidateId");
  const journeyDbIdFromUrl = searchParams?.get("journeyId");

  const { t, language } = useLanguage();
  const params = useParams();
  const visaJourneyParam = (params?.["visa-journey"] as string) || "ir-1";

  // ── Category <-> active candidate alignment ────────────────────────────────
  // The URL decides the category. The candidate is resolved DURING RENDER from the
  // roster (URL candidateId in this category -> active candidate in this category ->
  // last used in this category -> the category's first candidate), so the first
  // /api/journeys/initialize request already carries it: no load of another
  // category's candidate first. Runs again on every route / search-param change, which
  // covers direct links, back/forward and My Journeys. An empty category resolves to
  // null: the base journey loads without a candidate and nothing is created.
  // The roster is authoritative only after the profile loaded and the saved active
  // candidate was restored; until then the wizard waits instead of fetching with a
  // placeholder candidate.
  const rosterReady = !userId || isRosterReady;
  const routeCategory = JOURNEY_SLUG_TO_DATA_KEY[visaJourneyParam] || visaJourneyParam;
  const resolvedCandidate = rosterReady
    ? resolveJourneyCandidate({
        category: routeCategory,
        roster: candidates,
        urlCandidateId: candidateIdFromUrl,
        activeCandidateId,
        lastUsedByPool: typeof window !== "undefined" ? readLastUsedByPool() : {},
      })
    : null;
  const effectiveCandidateId = resolvedCandidate?.id;

  useEffect(() => {
    if (resolvedCandidate && resolvedCandidate.id !== activeCandidateId) {
      setActiveCandidateId(resolvedCandidate.id, { silent: true });
    }
  }, [resolvedCandidate, activeCandidateId, setActiveCandidateId]);

  // IR-5 is hidden on production (see lib/feature-flags). Block both the detail
  // slug (`ir-5`) and the roadmap slug (`ir5-journey`) so a leaked or bookmarked
  // link cannot open IR-5. Hooks are declared before any early return to keep a
  // stable hook order across renders.
  const router = useRouter();

  // Strip candidateId / journeyId from the URL once they've been consumed so
  // the address bar shows a clean path and bookmarks / shares don't leak IDs.
  useEffect(() => {
    if (!candidateIdFromUrl && !journeyDbIdFromUrl) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("candidateId");
    url.searchParams.delete("journeyId");
    router.replace(url.pathname + (url.search || ""), { scroll: false });
  }, [candidateIdFromUrl, journeyDbIdFromUrl, router]);

  const isIr5Route = visaJourneyParam === "ir-5" || visaJourneyParam === "ir5-journey";
  // IR-2 is gated the same way (lib/feature-flags), covering both slugs.
  const isIr2Route = visaJourneyParam === "ir-2" || visaJourneyParam === "ir2-journey";
  const isF4Route = visaJourneyParam === "f-4" || visaJourneyParam === "f4-journey";
  const isHiddenRoute =
    (isIr5Route && !IR5_ENABLED) || (isIr2Route && !IR2_ENABLED) || (isF4Route && !F4_ENABLED);

  // The journey URL is AUTHORITATIVE for the category (PROJECT_KNOWLEDGE 4.7: "URL base is
  // authoritative ... deliberately NOT candidate-authoritative"). We deliberately do NOT
  // auto-push the URL to follow the active candidate's visaCategory here. The primary
  // candidate's category DEFAULTS to "IR-5" when profile.visaType is unset
  // (getDefaultCandidatesForVisa), so a candidate-authoritative redirect bounced the user off
  // ir1-journey to ir5-journey and made it impossible to switch back to IR-1. Navigation on an
  // explicit switch is owned solely by CandidateSwitcherTray; adding a candidate navigates from
  // AddCandidateModal. Keeping the URL authoritative here removes the bounce.

  useEffect(() => {
    if (isHiddenRoute) {
      router.replace("/visa-category/ir1-journey");
      // router.replace("/visa-category");
    }
  }, [isHiddenRoute, router]);

  if (isHiddenRoute) {
    return null;
  }

  if (isJourneySlug(visaJourneyParam)) {
    return <JourneyDetailPage slug={visaJourneyParam} />;
  }

  const visaJourney = JOURNEY_SLUG_TO_DATA_KEY[visaJourneyParam] || visaJourneyParam;

  const [showScenarioModal, setShowScenarioModal] = useState(false);
  const [relationshipNotesOpen, setRelationshipNotesOpen] = useState(false);

  // Static lookup — resolves synchronously, no network call needed
  const roadmapData = resolveJourneyData(visaJourney) as RoadmapData | null;
  const dataLoaded = true;
  const hasScenarios = !!(
    roadmapData &&
    (roadmapData.chapters || (roadmapData as any).stages || []).some((s: any) =>
      (s.steps || []).some((st: any) => st.scenarioSpecific)
    )
  );

  const { state, actions, isLoaded, hasExistingProgress, isSyncing, error } = useWizard({
    // Wait for the roster before the first initialize request (see alignment above).
    userId: rosterReady ? userId : null,
    journeyId: visaJourney,
    candidateId: effectiveCandidateId,
    journeyDbId: journeyDbIdFromUrl,
    roadmapData,
  });

  const isSignedIn = !!user;
  const [journeyDecisionMade, setJourneyDecisionMade] = useState(false);
  const [startFreshModalOpen, setStartFreshModalOpen] = useState(false);

  // Reset decision state when active candidate changes so fresh candidate journeys start properly
  useEffect(() => {
    setJourneyDecisionMade(false);
  }, [activeCandidate?.id]);

  const showDecisionScreen = isLoaded && isSignedIn && hasExistingProgress && !journeyDecisionMade;

  const confirmStartFresh = async () => {
    await actions.resetProgress();
    setJourneyDecisionMade(true);
    setStartFreshModalOpen(false);
  };
  const handleScenarioSelect = (type: string) => actions.setScenario(type);

  useEffect(() => {
    if (hasScenarios && isLoaded && journeyDecisionMade && !state.scenarioType) {
      setShowScenarioModal(true);
    }
  }, [hasScenarios, isLoaded, state.scenarioType, journeyDecisionMade]);

  useEffect(() => {
    if (isLoaded && isSignedIn && !hasExistingProgress && !journeyDecisionMade) {
      actions.startJourney();
      setJourneyDecisionMade(true);
    }
  }, [isLoaded, isSignedIn, hasExistingProgress, journeyDecisionMade, actions]);

  if (!isLoaded || !dataLoaded || !rosterReady) {
    return (
      <div className="animate-in fade-in min-h-screen w-full bg-background pt-[70px] duration-300">
        {/* Skeleton nav bar */}
        <div className="sticky top-[70px] z-40 flex h-[52px] shrink-0 items-center gap-3 border-b border-border bg-card px-5 pt-2">
          <div className="h-4 w-20 animate-pulse rounded bg-muted" />
        </div>

        {/* Skeleton dashboard content */}
        <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-5 sm:py-8">
          {/* Hero skeleton */}
          <div className="space-y-4 overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-8">
            <div className="h-4 w-32 max-w-full animate-pulse rounded bg-muted" />
            <div className="h-8 w-full max-w-[288px] animate-pulse rounded bg-muted" />
            <div className="h-4 w-full max-w-md animate-pulse rounded bg-muted/60" />
          </div>

          {/* Chapter cards skeleton */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="animate-pulse space-y-4 rounded-2xl border border-border bg-card p-6"
              >
                <div className="h-3 w-20 rounded bg-muted" />
                <div className="h-5 w-40 rounded bg-muted" />
                <div className="h-2 w-full rounded-full bg-muted/60" />
              </div>
            ))}
          </div>

          {/* Steps skeleton */}
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="flex animate-pulse items-center gap-4 rounded-xl border border-border bg-card p-5"
              >
                <div className="h-8 w-8 shrink-0 rounded-full bg-muted" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-48 rounded bg-muted" />
                  <div className="h-3 w-32 rounded bg-muted/60" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-8">
        <div className="mb-2 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertCircle size={32} />
        </div>
        <h2 className="text-2xl font-bold text-foreground">Connection Error</h2>
        <p className="max-w-md text-center text-muted-foreground">
          {error.message ||
            "Failed to synchronize your journey. This usually happens when the configuration file for your visa type is missing or inaccessible."}
        </p>
        <button
          onClick={() => window.location.reload()}
          className="bg-primary hover:bg-primary/90 mt-4 rounded-lg px-6 py-2 font-semibold text-white transition-colors"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  if (!roadmapData) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center text-lg text-muted-foreground">
          Journey data not found for {visaJourney}
        </div>
      </div>
    );
  }

  // IR-1/CR-1 keep the dedicated (legacy) spouse UI.
  const normCategory = (visaJourney || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (normCategory.startsWith("ir1") || normCategory.startsWith("cr1")) {
    return (
      <RoadmapLayoutSpouse
        key={`${visaJourney}_${activeCandidate?.id || "default"}`}
        data={roadmapData}
        state={state}
        actions={actions as any}
      />
    );
  }

  // Any JSON-driven journey (chapters-schema) renders through the generic engine —
  // ir-5 today, and ANY future category whose JSON follows the chapters schema.
  if (roadmapData && Array.isArray((roadmapData as any).chapters)) {
    return (
      <RoadmapLayoutEngine
        key={`${visaJourney}_${activeCandidate?.id || "default"}`}
        data={roadmapData as any}
        state={state}
        actions={actions as any}
      />
    );
  }

  // Fallback for old-schema journeys (Old UI)
  return (
    <section id={visaJourneyParam} className="block">
      <div className="site-main-px site-main-py w-full">
        <div className="mb-8 w-full md:mb-12">
          {/* Header */}
          <div className="mb-2 flex flex-col justify-between gap-4 md:flex-row md:items-start">
            <div className="flex-1">
              <div className="mb-3 flex items-center gap-2 md:mb-4">
                <h1 className="text-3xl font-bold md:text-5xl">
                  {language === "ur" && (roadmapData as any).titleUr
                    ? (roadmapData as any).titleUr
                    : (roadmapData as any).journey_name ||
                      (roadmapData as any).title ||
                      t("ir1Journey.title")}
                </h1>
                <VisaCategoryTooltip roadmapData={roadmapData} language={language} />
              </div>
              <p className="mb-6 max-w-2xl text-base text-muted-foreground md:mb-8 md:text-lg">
                {language === "ur" && (roadmapData as any).descriptionUr
                  ? (roadmapData as any).descriptionUr
                  : (roadmapData as any).journey_description ||
                    (roadmapData as any).description ||
                    t("ir1Journey.description")}
              </p>
            </div>
            {isSignedIn && (
              <div className="mt-2 flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
                {isSyncing ? (
                  <>
                    <Loader size="sm" />
                    <span>{t("ir1Journey.saving")}</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">
                      {t("visaJourney.autoSaved")}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          {state.scenarioType && (
            <TooltipProvider>
              <Tooltip>
                <div className="border-primary/20 bg-primary/5 mb-6 overflow-hidden rounded-xl border">
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => setRelationshipNotesOpen((prev) => !prev)}
                      className="hover:bg-primary/10 flex w-full cursor-pointer items-center justify-between p-4 transition"
                    >
                      <div className="flex gap-1">
                        <p className="font-semibold tracking-wide text-muted-foreground uppercase">
                          {roadmapData.scenarios ? "Visa Type:" : "Relationship Type:"}
                        </p>
                        <p className="text-primary font-semibold">
                          {roadmapData.scenarios ? (
                            roadmapData.scenarios.find((s: any) => s.id === state.scenarioType)
                              ?.title
                          ) : (
                            <>
                              {state.scenarioType === "bio" && "Biological Child"}
                              {state.scenarioType === "step" && "Stepchild"}
                              {state.scenarioType === "adopted" && "Adopted Child"}
                            </>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          role="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowScenarioModal(true);
                          }}
                          className="text-primary cursor-pointer text-sm font-medium hover:underline"
                        >
                          Change
                        </span>
                        <motion.div animate={{ rotate: relationshipNotesOpen ? 180 : 0 }}>
                          <ChevronDown className="text-primary h-4 w-4" />
                        </motion.div>
                      </div>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {relationshipNotesOpen ? "Click to collapse" : "Click to expand"}
                  </TooltipContent>
                  {relationshipNotesOpen &&
                    (roadmapData as any).scenarioNotes &&
                    (roadmapData as any).scenarioNotes[state.scenarioType] && (
                      <div className="text-muted-foreground border-primary/10 border-t px-4 pb-4 text-sm">
                        {(roadmapData as any).scenarioNotes[state.scenarioType]}
                      </div>
                    )}
                </div>
              </Tooltip>
            </TooltipProvider>
          )}

          {/* Stage Overview */}
          <div className="mb-12">
            <div className="mb-6 flex items-center gap-3 md:mb-8">
              <div className="bg-primary h-6 w-1 rounded-full md:h-8" />
              <h2 className="text-xl font-bold tracking-tight text-foreground md:text-2xl">
                {(() => {
                  const chapters = roadmapData.chapters || (roadmapData as any).stages || [];
                  const visibleStagesCount = chapters.filter(
                    (s: any) =>
                      !hasScenarios ||
                      !s.scenarioSpecific ||
                      s.scenarioSpecific === state.scenarioType
                  ).length;
                  return `The ${visibleStagesCount} Stages of Your Journey`;
                })()}
              </h2>
            </div>
            <div className="flex w-full snap-x snap-mandatory justify-start gap-4 overflow-x-auto px-4 pt-2 pb-6">
              {(roadmapData.chapters || (roadmapData as any).stages || [])
                .filter(
                  (stage: any) =>
                    !hasScenarios ||
                    !stage.scenarioSpecific ||
                    stage.scenarioSpecific === state.scenarioType
                )
                .map((stage: any, sIdx: number, filteredStages: any[]) => {
                  const iconName = stage.icon || (stage as any).chapter_icon || "FileText";
                  const Icon = STAGE_ICON_MAP[iconName] || FileText;
                  const isLast = sIdx === filteredStages.length - 1;
                  const stageId = stage.chapter_key || stage.id;
                  const stageName = stage.chapter_name || stage.name;
                  return (
                    <div key={stageId} className="relative w-52 shrink-0 snap-center">
                      <div className="flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-sm">
                        <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-muted/60">
                          <Icon className="text-primary h-5 w-5" />
                        </div>
                        <span className="mb-1 text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                          {t("visaJourney.stageShort", { stage: sIdx + 1 })}
                        </span>
                        <h4 className="mb-2 text-[15px] font-bold text-foreground">{stageName}</h4>
                      </div>
                      {!isLast && (
                        <div className="absolute top-1/2 left-[calc(100%+8px)] hidden -translate-y-1/2 lg:flex">
                          <ArrowRight className="h-6 w-6 text-muted-foreground/40" />
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>

          {!showDecisionScreen && (
            <Wizard
              roadmapData={roadmapData}
              state={state}
              actions={actions}
              isLoaded={isLoaded}
              selectedScenario={state.scenarioType}
              hasScenarios={hasScenarios}
            />
          )}
        </div>
      </div>

      <ConfirmationModal
        open={startFreshModalOpen}
        onOpenChange={setStartFreshModalOpen}
        title={t("visaJourney.startFresh")}
        description={t("ir1Journey.startFreshDesc")}
        confirmText={t("visaJourney.startFresh")}
        onConfirm={confirmStartFresh}
      />

      <ScenarioSelectionModal
        isOpen={showScenarioModal}
        currentType={state.scenarioType}
        onClose={() => setShowScenarioModal(false)}
        onConfirm={handleScenarioSelect}
        options={roadmapData.scenarios || []}
        title="Select Visa Type"
        description="Choose the relation type that applies to your case."
      />
    </section>
  );
}

interface WizardProps {
  roadmapData: RoadmapData;
  state: WizardState;
  actions: any;
  isLoaded: boolean;
  selectedScenario: string | undefined;
  hasScenarios: boolean;
}

function Wizard({
  roadmapData,
  state,
  actions,
  isLoaded,
  selectedScenario,
  hasScenarios,
}: WizardProps) {
  const [isVaultOpen, setIsVaultOpen] = useState(false);
  const { t } = useLanguage();

  if (!isLoaded) return null;

  const currentStage = (roadmapData.chapters || (roadmapData as any).stages || [])[
    state.currentStage
  ];
  const currentStep = currentStage?.steps[state.currentStep || 0];

  if (!currentStep || !currentStage) return null;

  return (
    <div className="flex flex-col gap-6">
      <button
        onClick={() => setIsVaultOpen(true)}
        className="flex items-center gap-2 rounded-xl border border-border bg-card px-5 py-2.5 font-bold text-foreground"
      >
        <Folder className="h-5 w-5 text-amber-500 dark:text-amber-400" />
        {t("ir1Journey.documentVault")}
      </button>

      <div className="flex flex-col gap-6 overflow-hidden rounded-xl border border-border bg-card shadow-sm md:flex-row">
        <aside className="w-full border-r border-border bg-muted/40 md:w-[320px]">
          <ProgressTree
            roadmapData={roadmapData}
            state={state}
            onSelectStep={(st, sp) => {
              actions.setStage(st);
              actions.setCurrentStep(sp);
            }}
            onToggleComplete={actions.toggleComplete}
            selectedScenario={selectedScenario}
            hasScenarios={hasScenarios}
          />
        </aside>
        <main className="flex-1 p-8">
          {currentStep && (
            <StepDetail
              step={currentStep}
              stage={currentStage}
              state={state}
              onToggleComplete={actions.toggleComplete}
              onNext={() => {}}
              onPrev={() => {}}
              isFirst={false}
              isLast={false}
            />
          )}
        </main>
      </div>

      <DocumentVault
        roadmapData={roadmapData}
        isOpen={isVaultOpen}
        onClose={() => setIsVaultOpen(false)}
        state={state}
        onToggleDocument={actions.toggleDocument}
        onUpdateNote={actions.updateNote}
        onUpload={actions.uploadDocument}
        onClearUpload={actions.clearDocument}
      />
    </div>
  );
}
