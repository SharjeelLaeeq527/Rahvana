/* eslint-disable @typescript-eslint/no-explicit-any */
// Dynamic refactoring in progress
"use client";

import { JOURNEY_STEP_SHELL, JOURNEY_VIEW_TOP } from "@/app/components/journey-engine/viewSpacing";
import React, { useEffect, useLayoutEffect, useMemo, useState, useCallback, useRef } from "react";
import { JourneyGuidePage } from "@/app/components/shared/GuidePageOverlay";
import { ToolPageOverlay } from "@/app/components/shared/ToolPageOverlay";
import { E, msg } from "@/lib/errors";
import { useLanguage } from "@/app/context/LanguageContext";
import { getStepApplicantRules } from "@/lib/journey/applicantScope";
import {
  getApplicantAvatarPalette,
  getApplicantInitials,
  getApplicantStepState,
  getNextTodoApplicantForStep,
} from "@/lib/journey/applicantHelpers";
import { ApplicantSubtaskList } from "./ApplicantSubtaskList";
import { ApplicantStepActions } from "./ApplicantStepActions";

/**
 * Per-person tools that render their own "Mark {name} done" card (so the generic
 * per-person panel only shows the strip for them).
 */
function toolHasOwnPersonActions(tool: any, stepKey: string): boolean {
  if (!tool) return false;
  if (tool.type === "f4_wait_docs" || tool.type === "f4_cspa_watch") return true;
  if (stepKey === "step_2_4" && tool.doc_list) return true;
  return false;
}
import { useActiveApplicantsSafe, useApplicantScopedWizard } from "./useApplicantScopedWizard";
import { attachApplicantFacts } from "@/lib/journey/applicantFacts";
import type { ApplicantStepStatus } from "@/types/applicant";
import {
  ArrowLeft,
  Zap,
  CheckCircle2,
  CheckCircle,
  CheckSquare,
  ArrowRight,
  ShieldCheck,
  Search,
  MessageSquare,
  Scale,
  Globe,
  Lock,
  Check,
  Book,
  Camera,
  FileCheck,
  X,
  Mail,
  ExternalLink,
  Monitor,
  Upload,
  CreditCard,
  Wallet,
  User,
  FileText,
  ClipboardList,
  ChevronLeft,
  Info,
  Eye,
  Trash2,
  Truck,
  MoreVertical,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ZoomableGuideImage } from "@/app/components/shared/ZoomableGuideImage";
import {
  RoadmapDataV3,
  QuestSuiteV3,
  TutorialStepV3,
  TutorialStepData,
  DocumentGatheringItemV3,
  ActionCardV3,
} from "./types";
import { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";
import {
  getAllActiveSteps,
  getStageProgress,
  getActiveStepsForStage,
  getApplicantsForStep,
  resolveApplicantsList,
  filterCivilDocGroupsForApplicant,
} from "./journeyHelpers";
import CredentialFormModal from "@/app/(main)/portal-wallet/components/CredentialFormModal";
import ViewCredentialModal from "@/app/(main)/portal-wallet/components/ViewCredentialModal";
import { ImportUscisModal } from "@/app/components/portal-wallet/ImportUscisModal";
import { useToast } from "@/app/components/shared/ToastProvider";
import { ConfirmationModal } from "@/app/components/shared/ConfirmationModal";
import { TutorialVideo } from "@/app/components/shared/TutorialVideo";
import Image from "next/image";
import Link from "next/link";
import { SubmissionTutorialOverlay } from "./components/SubmissionTutorialData";
import {
  mapDocumentNameToId,
  fetchUserJourneysCached,
  syncQuestionnaireAnswersToFlags,
} from "@/lib/document-vault/journey-mapping";
import { useDocumentVaultStore } from "@/lib/document-vault/store";
import { useInitDocumentVault } from "@/lib/document-vault/useInitDocumentVault";
import { DocumentUploadModal } from "@/app/components/document-vault/DocumentUploadModal";
import { MultipleDocumentUploadModal } from "@/app/components/document-vault/MultipleDocumentUploadModal";
import { ALL_DOCUMENTS } from "@/lib/document-vault/document-definitions";
import {
  doesUploadedDocMatchApplicant,
  isVaultDefinitionCaseShared,
} from "@/lib/document-vault/personalization-engine";
import { useAuth } from "@/app/context/AuthContext";
import { useUserProfile } from "@/app/context/UserProfileContext";
import { usePortalWallet } from "./hooks/usePortalWallet";
import { useCandidate } from "@/app/context/CandidateContext";
import { useFilingQuiz } from "./hooks/useFilingQuiz";
import { useSponsorship } from "./hooks/useSponsorship";
import { DocActionModal } from "./components/DocActionModal";
// import { HouseholdMemberTool } from "./components/HouseholdMemberTool";
// import { EvidenceStrengthMeter } from "./components/EvidenceStrengthMeter";
import { DocCaseStrengthMeter } from "./components/DocCaseStrengthMeter";
// import { EligibilityRiskBanner } from "./components/EligibilityRiskBanner";
import { Chapter1HealthPanel } from "./components/Chapter1HealthPanel";
import type { StepChecker } from "@/lib/case-strength/step-checkers";
import { FloatingSidePanel } from "./components/FloatingSidePanel";
import {
  ConsistencyBaselineCapture,
  type ConsistencyBaseline,
} from "./components/ConsistencyBaselineCapture";
import { Ds260BaselineCapture, type Ds260Baseline } from "./components/Ds260BaselineCapture";
import {
  BeneficiaryResidenceCapture,
  type BeneficiaryBaseline,
} from "./components/BeneficiaryResidenceCapture";
import { FileQualityPreCheck } from "./components/FileQualityPreCheck";
import { PreSubmissionSnapshot } from "./components/PreSubmissionSnapshot";
import { PacketSectionChecklist } from "./components/PacketSectionChecklist";
import { getQuestionnaireConfig, IR1_QUESTIONNAIRE_CONFIG } from "@/lib/questionnaire";
import { computeDocumentList, deriveDocAnswers } from "@/lib/questionnaire/engine";
import type { QuestionnaireResult, ConditionalDocument } from "@/lib/questionnaire/types";
import { StepHeader } from "./StepHeader";
import { CeacCredsModal, NvcFeeModal } from "./PortalWalletManager";
import { SponsorshipModule } from "./components/SponsorshipModule";
import {
  CivilDocGuideOverlay,
  FinancialDocGuideOverlay,
  HouseholdDocGuideOverlay,
} from "./DocumentGuideOverlays";
import {
  MedicalTutOverlay,
  CourierTutOverlay,
  InterviewDayTutOverlay,
} from "./GuideTutorialOverlays";
import { DqRecordingTool } from "./components/DqRecordingTool";
import { AppointmentReceivedTool } from "./components/AppointmentReceivedTool";
import { MedicalExamTool } from "./components/MedicalExamTool";
import { PolioCertificateTool } from "./components/PolioCertificateTool";
import { PoliceClearanceTool } from "./components/PoliceClearanceTool";
import { AwaitingReviewStep } from "./components/AwaitingReviewStep";
import { GuideStepRenderer, AwaitingDecisionTool } from "./components/GuideStepRenderer";
import { NoticeTriageTool } from "./components/NoticeTriageTool";
// import { getStepIcon } from "./StepIcon";
import { SubmissionReviewTool } from "./components/SubmissionReviewTool";
import { MedicalExamGuideTool } from "./components/MedicalExamGuideTool";
import { CourierRegistrationTool } from "./components/CourierRegistrationTool";
import { InterviewPrepTool } from "./components/InterviewPrepTool";
import { DocListSection } from "./components/DocListSection";
import { AdministrativeProcessingTool } from "./components/AdministrativeProcessingTool";
import { InterviewDayTool } from "./components/InterviewDayTool";
import { InterviewOutcomeTool } from "./components/InterviewOutcomeTool";
import { TrackVisaIssuanceTool } from "./components/TrackVisaIssuanceTool";
import { Respond221gTool } from "./components/Respond221gTool";
import { Input221gTool } from "./components/Input221gTool";
import { PriorityDateWaitTool } from "./components/PriorityDateWaitTool";
import { FamilyUpdatesTool } from "./components/FamilyUpdatesTool";
import { WaitDocsValidityTool } from "./components/WaitDocsValidityTool";
import { CspaWatchTool } from "./components/CspaWatchTool";
import { Ds260ApplicantTracker } from "./components/Ds260ApplicantTracker";
import { CivilDocsApplicantTracker } from "./components/CivilDocsApplicantTracker";
import CaseRegistrationForm from "./components/CaseRegistrationForm";
import { StepEntitlementBanner } from "@/app/components/entitlements/StepEntitlementBanner";
import { useStepEntitlement } from "./useStepEntitlement";
import { StepLockedContent } from "./StepLockedContent";
import { useJourneyPlan } from "@/app/context/useJourneyPlan";
import { UpgradeModal } from "@/app/components/entitlements/UpgradeModal";
import { getStepLockStatus, getModalFeatureForTier } from "@/lib/entitlements/hardLockRules";
import { ApprovalNoticeTool } from "./components/ApprovalNoticeTool";
import { InterviewSchedulingTool } from "./components/InterviewSchedulingTool";
import RegisterReceiptStep from "./components/RegisterReceiptStep";
import TrackCaseStatusStep from "./components/TrackCaseStatusStep";
import { FinancialChecklistTool } from "./components/FinancialChecklistTool";
import { ApUpdateModal } from "./PortalWalletManager";
import { HouseholdSponsorshipTool } from "./components/HouseholdSponsorshipTool";
import { DocumentQuestionnaire } from "@/app/components/questionnaire/DocumentQuestionnaire";
import { QuestRenderer } from "./QuestRenderer";
import { CompanionToolCard } from "./components/CompanionToolCard";
import { ActionStepRenderer } from "./ActionStepRenderer";
import { DocumentChecklistTool } from "./components/DocumentChecklistTool";
import { SafeHtml } from "../shared/SafeHTML";
// Medical / PCC journey-module wiring (mirrors journey-spouse/StepView).
import { MedicalBookingModule } from "./components/MedicalBookingModule";
import { PccFilingModule } from "./components/PccFilingModule";
import {
  isJourneyRequestLocked,
  isPccRequestLocked,
  type JourneyServiceRecord,
} from "@/lib/journey/toolModeGuards";
import { useJourneyServiceStatus, patchPccReceived } from "@/lib/journey/useJourneyServiceStatus";
import { getBaseVisaCategory } from "@/lib/candidate/visaCategory";

/**
 * Find a vault document that matches an item, considering dynamic categories.
 * When a parent doc (e.g. "Proof of U.S. Citizenship") has `isDynamicCategory: true`,
 * the MultipleDocumentUploadModal stores uploads under the sub-type's mapped ID
 * (e.g. "passport-petitioner" for "U.S. passport") or a dynamic slot ID.
 * This function checks all those possibilities so the status badge shows "Uploaded".
 */
function findVaultDocForItem<T extends { documentDefId: string; applicantId?: string | null }>(
  itemTitle: string,
  mappedId: string,
  uploadedDocs: T[],
  applicantId?: string | null
): T | undefined {
  const matchesApplicant = (d: T, defId: string) => {
    if (!applicantId) return true;
    const def = ALL_DOCUMENTS.find((x) => x.id === defId);
    return doesUploadedDocMatchApplicant(d as any, def, applicantId);
  };

  // 1. Direct exact match
  const direct = uploadedDocs.find(
    (d) => d.documentDefId === mappedId && matchesApplicant(d, mappedId)
  );
  if (direct) return direct;

  // 2. Check if the mapped ID is a dynamic-category parent
  const parentDef = ALL_DOCUMENTS.find((d) => d.id === mappedId);
  if (!parentDef?.isDynamicCategory) return undefined;

  const parentCategory = (parentDef as any).category as string;

  // 3. Check sub-type mapped IDs from suggestions
  if (parentDef.suggestions) {
    for (const opt of parentDef.suggestions) {
      const subId = mapDocumentNameToId(opt);
      if (subId !== mappedId && subId !== "misc-document") {
        const m = uploadedDocs.find((d) => d.documentDefId === subId && matchesApplicant(d, subId));
        if (m) return m;
      }
    }
  }

  // 4. Check dynamic slot IDs – return any doc under this parent's category
  if (parentCategory) {
    const m = uploadedDocs.find(
      (d) =>
        d.documentDefId.startsWith(`dynamic-${parentCategory}-`) &&
        matchesApplicant(d, d.documentDefId)
    );
    if (m) return m;
  }

  return undefined;
}

export function getEffectiveDocDef(id: string | null) {
  if (!id) return null;
  const doc = ALL_DOCUMENTS.find((d) => d.id === id);
  if (doc) return doc;

  const baseIds = [
    "joint-i864",
    "joint-tax-returns",
    "joint-w2",
    "joint-employment-letter",
    "joint-pay-stubs",
    "joint-assets",
    "joint-citizenship-proof",
    "i-864a-contract",
    "household-member-income",
    "household-member-residence",
    "hh-marriage",
    "hh-id",
    "hh-birth",
    "hh-family-link",
  ];

  for (const baseId of baseIds) {
    if (id.startsWith(baseId)) {
      const baseDoc = ALL_DOCUMENTS.find((d) => d.id === baseId);
      if (baseDoc) {
        let customName = baseDoc.name;
        if (id.includes("-joint-sponsor-")) {
          const match = id.match(/-joint-sponsor-(\d+)/);
          const index = match ? match[1] : "1";
          customName = `${baseDoc.name} Joint Sponsor ${index}`;
        } else if (id.includes("-household-member-")) {
          const match = id.match(/-household-member-(\d+)/);
          const index = match ? match[1] : "1";
          customName = `${baseDoc.name} Household Member ${index}`;
        }
        return {
          ...baseDoc,
          id,
          name: customName,
        };
      }
    }
  }
  return null;
}

interface StepViewProps {
  data: RoadmapDataV3;
  state: WizardState;
  /** Category-specific step-checker registry (resolved from journey_type). */
  registry?: Record<string, StepChecker>;
  actions: {
    toggleComplete: (id: string) => void;
    setCurrentStep: (idx: number | null) => void;
    setStage: (idx: number) => void;
    updateAnswers: (answers: Record<string, unknown>) => void;
    updateMetadata: (data: Record<string, unknown>) => void;
    updateDocumentStatus?: (
      docId: string,
      status: "not-started" | "in-progress" | "reviewed"
    ) => Promise<void>;
    savePaymentMethod?: (methodValue: string) => Promise<void>;
    saveMailingDetails?: (carrier: string, trackingNumber: string) => Promise<void>;
    /** F-4 per-applicant sub-task (see useWizard). */
    setApplicantStepStatus?: (
      stepKey: string,
      applicantId: string,
      status: ApplicantStepStatus
    ) => Promise<{ parentStatus: string } | null>;
    updateApplicantData?: (applicantId: string, patch: Record<string, unknown>) => Promise<void>;
    refreshProgress?: () => Promise<void>;
  };
  onBack: () => void;
  onSelectChapter?: (chapterIdx: number) => void;
  onSelectStep?: (chapterIdx: number, stepIdx: number, applicantId?: string | null) => void;
  /** Launch a service/tool through the shared roadmap toolbox (breadcrumb chrome).
   *  The optional second arg is the step key to auto-complete when the service is saved. */
  onLaunchTool?: (toolKey: string, autoCompleteStepKey?: string | null) => void;
  /** F-4: person whose sub-task is open (per_applicant steps only). */
  selectedApplicantId?: string | null;
  onSelectApplicant?: (applicantId: string | null) => void;
}

export const StepView: React.FC<StepViewProps> = ({
  data,
  state: rawState,
  registry,
  actions: rawActions,
  onBack,
  onSelectChapter,
  onSelectStep,
  onLaunchTool,
  selectedApplicantId = null,
  onSelectApplicant,
}) => {
  // ── F-4 per-applicant scope (no-op for case-scoped steps and IR-1/IR-2/IR-5) ──
  const { t } = useLanguage();
  const ctxApplicants = useActiveApplicantsSafe(rawState.metadata);
  const activeApplicants = useMemo(
    () =>
      ctxApplicants.length > 0
        ? ctxApplicants
        : attachApplicantFacts(resolveApplicantsList(null, rawState.metadata), rawState.metadata),
    [ctxApplicants, rawState.metadata]
  );
  const rawChapters = data.chapters || (data as any).stages;
  const rawStep = rawChapters?.[rawState.currentStage]?.steps?.[rawState.currentStep || 0];
  const applicantRules = getStepApplicantRules(rawStep);
  const isPerApplicant = applicantRules.scope === "per_applicant";
  const visibleStepApplicants = useMemo(
    () => (isPerApplicant ? getApplicantsForStep(rawStep, activeApplicants) : []),
    [isPerApplicant, rawStep, activeApplicants]
  );
  // The selected person must be someone this step is for. Otherwise (no selection, or a
  // person carried over from another step who is not on this one) start with the next
  // person still to do, then the first person on the step.
  const rawStepKey = (rawStep as any)?.step_key || (rawStep as any)?.id || "";
  const selectedApplicant = isPerApplicant
    ? (visibleStepApplicants.find((a) => a.id === selectedApplicantId) ??
      getNextTodoApplicantForStep(
        rawStep,
        { applicants: rawState.applicantProgressByStep?.[rawStepKey] },
        activeApplicants
      ) ??
      visibleStepApplicants[0] ??
      null)
    : null;
  // Keep the layout (header, chapter list) on the same person StepView shows.
  useEffect(() => {
    if (!isPerApplicant || !selectedApplicant || !onSelectApplicant) return;
    if (selectedApplicant.id !== selectedApplicantId) onSelectApplicant(selectedApplicant.id);
  }, [isPerApplicant, selectedApplicant, selectedApplicantId, onSelectApplicant]);
  // Tools inside a per-applicant step read/write only the selected person's data.
  // Everything below keeps using `state` / `actions`.
  const { state, actions } = useApplicantScopedWizard(
    rawState,
    rawActions,
    isPerApplicant ? (selectedApplicant?.id ?? null) : null
  );
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const [guideOverlayUrl, setGuideOverlayUrl] = useState<string | null>(null);
  const [toolOverlayHref, setToolOverlayHref] = useState<string | null>(null);

  /** Opens internal tool hrefs inline; falls back to new tab for external URLs. */
  const openToolHref = (href: string) => {
    if (!href) return;
    if (href.startsWith("http://") || href.startsWith("https://")) {
      window.open(href, "_blank", "noopener,noreferrer");
    } else {
      setToolOverlayHref(href);
    }
  };
  // Top-level step/chapter detection logic for use throughout the file
  const chapters = data.chapters || (data as any).stages;
  const currentChapter = chapters?.[state.currentStage];
  const currentStep = currentChapter?.steps?.[state.currentStep || 0];
  const sId = currentStep?.step_key || (currentStep as any)?.id || "";
  const isChapter1 = sId.startsWith("step_1_");
  const isChapter2 = sId.startsWith("step_2_");
  const isChapter3 = sId.startsWith("step_3_");
  const normJourneyType = (data.journey_type || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const isIr5Journey = normJourneyType === "IR5";
  // IR-2 (and CR-2, same data file) has no I-130A step either, so its chapter-1 keys follow IR-5.
  const isIr2Journey = normJourneyType === "IR2" || normJourneyType === "CR2";
  // F-4 Chapter 1 reuses IR-2's step keys (no I-130A step), so it shares IR-2's layout. Without
  // this it fell through to IR-1's keys, which are shifted by one.
  const isF4Journey = normJourneyType === "F4";
  const usesNoI130aLayout = isIr5Journey || isIr2Journey || isF4Journey;
  const isUscisAccountStep = sId === "step_1_6" || (usesNoI130aLayout && sId === "step_1_5");
  const inlineGuideData = data.inline_guide_data || {};
  // ── Step-level entitlement gating ──────────────────────────────────────────
  const plan = useJourneyPlan(state);
  const effectiveTier = plan.tier;
  const stepEntitlement = useStepEntitlement(sId, state);

  // ── Server-synced Medical / PCC service status (mirrors journey-spouse/StepView) ──
  // The step summary card reflects the LIVE journey request, so deleting it in the
  // backend clears the card instead of showing ghost info.
  const journeyTypeToken = (data.journey_type || "IR1").toUpperCase().replace(/[^A-Z0-9]/g, "");
  // Shared resolver: "IR2" -> "IR-2" as before, and "F4" -> "F-4" (the old IR-only parsing
  // returned "F4", which matches no category).
  const toolJourneyCategory = getBaseVisaCategory(data.journey_type || "IR1");
  const toolJourneySlug = `${journeyTypeToken.toLowerCase()}-journey`;
  const serviceStatus = useJourneyServiceStatus({
    journeySlug: toolJourneySlug,
    candidateId: (state as any)?.candidateId || "candidate-1",
    // F-4: Medical / PCC lock per applicant, so one person's request never blocks another.
    applicantId: isPerApplicant ? (selectedApplicant?.id ?? null) : undefined,
    medicalMetadata: (state.metadata?.medicalBooking as JourneyServiceRecord) ?? null,
    pccMetadata: (state.metadata?.pccFiling as JourneyServiceRecord) ?? null,
    updateMetadata: actions?.updateMetadata,
  });

  const [upgradeModalFeature, setUpgradeModalFeature] = useState<string | null>(null);
  const [isApUpdateModalOpen, setIsApUpdateModalOpen] = useState(false);
  // Journey overlay visibility for the Medical booking / PCC filing tools.
  const [isMedicalBookingOpen, setIsMedicalBookingOpen] = useState(false);
  const [isPccFilingOpen, setIsPccFilingOpen] = useState(false);

  useEffect(() => {
    fetchUserJourneysCached().catch(() => {});
  }, []);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const customScrollContainerRef = useRef<HTMLDivElement>(null);
  const caseStrengthSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
    if (customScrollContainerRef.current) {
      customScrollContainerRef.current.scrollTop = 0;
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [sId, state.currentStep, state.currentStage]);
  // Add Evidence Note modal state

  const { user } = useAuth();
  const {
    config,
    openUploadModal,
    uploadModalOpen,
    closeUploadModal,
    selectedDocumentDefId,
    uploadApplicantId,
    reloadDocuments,
    uploadedDocuments,
    isReloadingDocs,
    isDeletingIds,
    deleteDocument,
    requiredDocuments,
  } = useDocumentVaultStore();

  // Safety-net vault init. The vault config is normally prefetched up in
  // RoadmapLayoutEngine (see lib/document-vault/useInitDocumentVault.ts), but tool steps
  // like the I-797 approval upload have no init of their own — so if that single
  // prefetch ever fails to land, `config` stays null and every upload modal opened
  // from a step is permanently stuck on "Initializing..." (disabled button).
  // Re-run the init here ONLY when config is missing, so we guarantee a usable config
  // without ever clobbering a richer one already loaded (e.g. with dynamic slots).
  useInitDocumentVault({
    journeyType: data.journey_type,
    backendId: state.backendId,
    metadata: state.metadata,
    userId: user?.id,
    skip: !!config,
  });

  const [activeUploadId, setActiveUploadId] = useState<string | null>(null);
  const [activeUploadType, setActiveUploadType] = useState<"doc" | "hh" | "financial" | null>(null);
  const [selectedGuideId, setSelectedGuideId] = useState<string | null>(null);

  const [journeyHeaderBottom, setJourneyHeaderBottom] = useState(112);

  useLayoutEffect(() => {
    const header = document.querySelector<HTMLElement>("[data-journey-header]");
    const updateHeaderBottom = () => {
      setJourneyHeaderBottom(header ? Math.max(0, header.getBoundingClientRect().bottom) : 112);
    };

    updateHeaderBottom();
    const observer = header ? new ResizeObserver(updateHeaderBottom) : null;
    if (header && observer) observer.observe(header);
    window.addEventListener("resize", updateHeaderBottom);
    window.addEventListener("scroll", updateHeaderBottom, true);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateHeaderBottom);
      window.removeEventListener("scroll", updateHeaderBottom, true);
    };
  }, []);

  useEffect(() => {
    if (
      selectedGuideId === "doc_passport_photos" ||
      selectedGuideId === "passport-photos" ||
      selectedGuideId === "photo-booth"
    ) {
      setSelectedGuideId(null);
      setToolOverlayHref("/passport");
    } else if (
      selectedGuideId === "doc_translations" ||
      selectedGuideId === "translations" ||
      selectedGuideId === "document-translation"
    ) {
      setSelectedGuideId(null);
      setToolOverlayHref("/document-translation");
    }
  }, [selectedGuideId]);

  useEffect(() => {
    if (!selectedGuideId || !inlineGuideData[selectedGuideId]) return;
    const title = inlineGuideData[selectedGuideId]?.title || "Guide";
    window.dispatchEvent(new CustomEvent("journey-overlay-name", { detail: title }));
    const handleClose = () => setSelectedGuideId(null);
    window.addEventListener("journey-overlay-close", handleClose);
    return () => {
      window.dispatchEvent(new CustomEvent("journey-overlay-name", { detail: null }));
      window.removeEventListener("journey-overlay-close", handleClose);
    };
  }, [selectedGuideId, inlineGuideData]);

  const [documentToDelete, setDocumentToDelete] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [docActionModal, setDocActionModal] = useState<{
    isOpen: boolean;
    doc: any | null;
    title?: string;
    subtitle?: string;
    hasGuide?: boolean;
    onReadGuide?: () => void;
    onUpload?: () => void;
  }>({
    isOpen: false,
    doc: null,
  });

  // Profile feeds OCR-extracted values (e.g. DOBs from passport upload) into the
  // step_1_4 consistency baseline so the user doesn't re-type them by hand.
  const { profile } = useUserProfile();

  // Document Questionnaire State (Chapter 1, Step 2)
  const isDocQuestionnaireCompleted = state.metadata?.docQuestionnaireCompleted === true;
  const [showDocQuestionnaire, setShowDocQuestionnaire] = useState(false);
  const [showPrerequisiteModal, setShowPrerequisiteModal] = useState(false);

  const { showToast } = useToast();

  // Resolve the questionnaire config for the current category.
  // Falls back to IR-1 if the journey_type has no questionnaire yet.
  const questionnaireConfig = useMemo(
    () => getQuestionnaireConfig(data.journey_type) ?? IR1_QUESTIONNAIRE_CONFIG,
    [data.journey_type]
  );

  // Derive document-questionnaire answers from Step 1 eligibility quest answers
  // so duplicate questions (prior marriage, criminal history) don't need to be asked again.
  const derivedDocAnswers = useMemo(() => {
    const eligibilityAnswers = state.answers?.["eligibility-suite"] as
      Record<string, Record<string, string | string[]>> | undefined;
    return deriveDocAnswers(eligibilityAnswers, questionnaireConfig);
  }, [state.answers, questionnaireConfig]);

  // Compute effective document items: use engine-finalized list if questionnaire done,
  // otherwise fall back to the raw JSON data
  const questionnaireDocItems = useMemo(() => {
    if (!isDocQuestionnaireCompleted) return null;
    const savedAnswers = state.metadata?.docQuestionnaireAnswers as
      Record<string, string> | undefined;
    if (!savedAnswers) return null;
    // Merge derived Step 1 answers underneath saved answers
    // (saved answers take priority if both exist)
    const mergedAnswers = { ...derivedDocAnswers, ...savedAnswers };
    const computed = computeDocumentList(questionnaireConfig, mergedAnswers);
    // Map ConditionalDocument shape to the document_items shape the UI uses
    return computed.map((doc: ConditionalDocument) => ({
      id: doc.id,
      name: doc.name,
      subtitle: doc.subtitle,
      tag: doc.tag === "joint_sponsor" ? "other" : doc.tag,
      guideUrl: doc.guideUrl,
      icon: doc.icon,
      group: doc.group,
      status: "not-started",
      required: doc.required,
    }));
  }, [isDocQuestionnaireCompleted, state.metadata?.docQuestionnaireAnswers, derivedDocAnswers]);

  const [multipleUploadModalState, setMultipleUploadModalState] = useState<{
    isOpen: boolean;
    categoryId: string;
    documentName: string;
    options: string[];
  }>({
    isOpen: false,
    categoryId: "",
    documentName: "",
    options: [],
  });

  // F-4: on a per-applicant step "completed" means the selected person is done
  const selectedPersonState =
    isPerApplicant && selectedApplicant
      ? getApplicantStepState(state.applicantProgressByStep[sId], selectedApplicant.id)
      : null;
  const isCompleted = isPerApplicant
    ? selectedPersonState?.status === "done"
    : state.completedSteps.has(sId);

  const handleToggleComplete = useCallback(() => {
    // F-4 per-applicant parent: toggle the selected person only, then move to the
    // next todo person on the SAME parent. The server completes the parent.
    if (isPerApplicant) {
      if (!selectedApplicant || !actions.setApplicantStepStatus) return;
      const stepKeyForPerson = currentStep.step_key || sId;
      const nextStatus = selectedPersonState?.status === "done" ? "todo" : "done";
      void actions
        .setApplicantStepStatus(stepKeyForPerson, selectedApplicant.id, nextStatus)
        .then((result) => {
          if (!result || nextStatus !== "done") return;
          const next = getNextTodoApplicantForStep(
            currentStep,
            { applicants: stateRef.current.applicantProgressByStep[stepKeyForPerson] },
            activeApplicants,
            selectedApplicant.id
          );
          if (next) onSelectApplicant?.(next.id);
        });
      return;
    }

    const stepKey = currentStep.step_key || sId;
    const isIr5 = isIr5Journey;

    const milestoneMetaMap: Record<string, { key: string; value?: () => string }> = {
      ...(isIr2Journey || isF4Journey
        ? {
            // IR2 Chapter 1 (no I-130A step); F-4 Chapter 1 uses the same keys. step_1_8 = Review & Sign, step_1_9 = Pay Fee & Submit,
            // step_1_17 = Receive Approval Notice (step_1_15 is "Save Your USCIS Receipt Number").
            step_1_5: { key: "uscisAccountCreated", value: () => "true" }, // Create USCIS Account
            step_1_9: { key: "submissionDate", value: () => new Date().toISOString().slice(0, 10) }, // Pay Fee & Submit, triggers c1_receipt_missing reminder
            step_1_17: { key: "approvalDate", value: () => new Date().toISOString().slice(0, 10) }, // Approval
          }
        : isIr5
          ? {
              // IR-5 Chapter 1 (no I-130A step, so keys are shifted down by 1 vs IR-1).
              // step_1_15 is "Register Receipt in CEAC Portal"; approval is step_1_17.
              step_1_5: { key: "uscisAccountCreated", value: () => "true" }, // Create USCIS Account — triggers c1_portal_not_saved reminder
              step_1_8: {
                key: "filingFeeDate",
                value: () => new Date().toISOString().slice(0, 10),
              }, // Pay Filing Fee
              step_1_9: {
                key: "submissionDate",
                value: () => new Date().toISOString().slice(0, 10),
              }, // Review & Submit — triggers c1_receipt_missing reminder
              step_1_17: {
                key: "approvalDate",
                value: () => new Date().toISOString().slice(0, 10),
              }, // Receive Approval Notice
            }
          : {
              // IR-1 Chapter 1 (has I-130A form step, so numbers include it)
              step_1_6: { key: "uscisAccountCreated", value: () => "true" }, // Create USCIS Account — triggers c1_portal_not_saved reminder
              step_1_9: {
                key: "filingFeeDate",
                value: () => new Date().toISOString().slice(0, 10),
              }, // Pay Filing Fee
              step_1_10: {
                key: "submissionDate",
                value: () => new Date().toISOString().slice(0, 10),
              }, // Review & Submit — triggers c1_receipt_missing reminder
              step_1_17: {
                key: "approvalDate",
                value: () => new Date().toISOString().slice(0, 10),
              }, // Approval
            }),
      // Shared Chapter 2 & 3 milestones (step numbers align across IR1 and IR5)
      step_2_10: { key: "dqDate", value: () => new Date().toISOString().slice(0, 10) },
      step_3_1: { key: "med_date", value: () => new Date().toISOString().slice(0, 10) }, // Medical exam date (if manually entered)
      // Fallback only: the step_2_12 "Interview Appointment Received" tool saves the real
      // interviewDate. In the engine JSONs (IR-5 / IR-2 / F-4) step_3_7 is "Review Document
      // Readiness", which is weeks before the interview, so the fallback sits on step_3_9
      // ("Attend Visa Interview"), where today really is the interview date.
      step_3_9: { key: "interviewDate", value: () => new Date().toISOString().slice(0, 10) },
      // No milestone for step_2_1 / step_2_2: the NVC case number and invoice ID are only
      // ever saved from what the user enters (a made-up value used to show on the
      // dashboard ticket and hid the "no NVC case number" check).
      step_3_7b: { key: "interviewEmbassy", value: () => "Islamabad" },
    };

    actions.toggleComplete(stepKey);
    const metaObj = milestoneMetaMap[stepKey];
    if (
      metaObj &&
      (state.metadata[metaObj.key] === undefined ||
        state.metadata[metaObj.key] === null ||
        state.metadata[metaObj.key] === "")
    ) {
      const value = metaObj.value ? metaObj.value() : new Date().toISOString().slice(0, 10);
      actions.updateMetadata({ [metaObj.key]: value });
    }
  }, [
    sId,
    currentStep,
    actions,
    state.metadata,
    isPerApplicant,
    selectedApplicant,
    selectedPersonState,
    activeApplicants,
    onSelectApplicant,
  ]);

  // --- 1. Extracted Hooks for State Management ---
  let candidateCtx;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    candidateCtx = useCandidate();
  } catch {
    candidateCtx = undefined;
  }
  const activeCandidateId = candidateCtx?.activeCandidateId || null;

  const {
    uscisCredentials,
    ceacCredentials,
    courierCredentials,
    previousUscis,
    isWalletFormOpen,
    setIsWalletFormOpen,
    isWalletViewOpen,
    setIsWalletViewOpen,
    walletPortalType,
    setWalletPortalType,
    walletMode,
    setWalletMode,
    isCeacModalOpen,
    setIsCeacModalOpen,
    handleSaveCredentials,
    handleLoadPreviousUscis,
    handleDeleteCredentials,
    handleRevealPassword,
    handleRevealAnswer,
    isSubmittingCreds,
    showDeleteConfirmation,
    setShowDeleteConfirmation,
  } = usePortalWallet({
    sId,
    journeyId: state.backendId || (state as any).journeyId || "",
    isCompleted,
    actions,
    candidateId: activeCandidateId,
  });

  const [isImportUscisModalOpen, setIsImportUscisModalOpen] = useState(false);
  const uscisPromptCheckedRef = useRef(false);

  useEffect(() => {
    const isUscisSetup =
      isUscisAccountStep || (currentStep as any)?.tool_data?.id === "uscis-account-setup";
    if (!isUscisSetup) return;

    if (
      !uscisCredentials &&
      previousUscis &&
      !state.metadata?.uscisImportPromptDismissed &&
      !uscisPromptCheckedRef.current
    ) {
      uscisPromptCheckedRef.current = true;
      setIsImportUscisModalOpen(true);
    }
  }, [
    isUscisAccountStep,
    currentStep,
    uscisCredentials,
    previousUscis,
    state.metadata?.uscisImportPromptDismissed,
  ]);

  const handleConfirmImportUscis = async () => {
    const success = await handleLoadPreviousUscis();
    if (success) {
      setIsImportUscisModalOpen(false);
      actions.updateMetadata({ uscisPortalSaved: "true" });
    }
  };

  const handleDeclineImportUscis = () => {
    setIsImportUscisModalOpen(false);
    actions.updateMetadata({ uscisImportPromptDismissed: true });
  };

  const {
    showQuiz,
    setShowQuiz,
    quizScreenIdx,
    setQuizScreenIdx,
    quizAnswers,
    setQuizAnswers,
    quizResult,
    setQuizResult,
    isLocked,
    setIsLocked,
    handleNextQuiz,
    handleConfirmation,
  } = useFilingQuiz({
    currentStep,
    isCompleted,
    actions,
    handleToggleComplete,
    metadata: state.metadata,
  });

  const {
    jsCount,
    setJsCount,
    hhCount,
    setHhCount,
    hhRelationships,
    setHhRelationships,
    hhDocsStatus,
    setHhDocsStatus,
    sponsorshipResult,
    sponsorshipDraft,
  } = useSponsorship({ metadata: state.metadata });

  // --- 2. Remaining Local State ---
  // "Launched" (the return-note banner) is remembered per step, and per PERSON on a
  // per-person step, so opening the DS-260 for one person does not mark it for everyone.
  const [launchedKeys, setLaunchedKeys] = useState<Set<string>>(() => new Set());
  const launchKey = isPerApplicant && selectedApplicant ? `${sId}:${selectedApplicant.id}` : sId;
  const isLaunched = launchedKeys.has(launchKey);
  const markLaunched = () =>
    setLaunchedKeys((prev) => (prev.has(launchKey) ? prev : new Set(prev).add(launchKey)));

  useEffect(() => {
    setLaunchedKeys(new Set());
  }, [sId]);

  // Guarded upload — checks entitlement before opening the vault upload modal
  const guardedOpenUploadModal = useCallback(
    (defId: string) => {
      if (!stepEntitlement.guard()) return;
      openUploadModal(defId);
    },
    [stepEntitlement, openUploadModal]
  );

  // NVC Fee States
  const [isNvcFeeModalOpen, setIsNvcFeeModalOpen] = useState(false);
  const nvcFeeData = state.metadata.nvcFeeStatus || {
    aos: "Not Started",
    iv: "Not Started",
    date: "",
    note: "",
  };

  // Civil Documents States
  const [activeCivilDoc, setActiveCivilDoc] = useState<any>(null);
  const [isCivilDocGuideOpen, setIsCivilDocGuideOpen] = useState(false);
  const [docGuideContext, setDocGuideContext] = useState<"civil" | "gathering">("civil");
  const civilDocsStatus = (state.metadata.civilDocsStatus as Record<string, string>) || {};
  const gatheringDocsStatus = (state.metadata.gatheringDocsStatus as Record<string, string>) || {};

  // Financial Documents States (Step 6)
  const [activeFinancialDoc, setActiveFinancialDoc] = useState<any>(null);
  const [isFinancialDocGuideOpen, setIsFinancialDocGuideOpen] = useState(false);
  const guardedSetIsFinancialDocGuideOpen = useCallback(
    (open: boolean) => {
      if (open && !stepEntitlement.guard()) return;
      setIsFinancialDocGuideOpen(open);
    },
    [stepEntitlement]
  );
  const financialDocsStatus = (state.metadata.financialDocsStatus as Record<string, string>) || {};

  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [tutorialIdx, setTutorialIdx] = useState(0);
  const [tutorialPath, setTutorialPath] = useState<"household_member" | "joint_sponsor" | null>(
    null
  );
  const [useCeacGuideData, setUseCeacGuideData] = useState(false); // Flag for Start CEAC Guide button

  // Household Member Builder States (Step 7)
  const [activeHhDoc, setActiveHhDoc] = useState<any>(null);
  const [isHhDocGuideOpen, setIsHhDocGuideOpen] = useState(false);

  // Sponsorship Calculator State

  // Selected scenario for Step 6 (Gather Financial Documents)
  const [selectedScenario, setSelectedScenario] = useState<string>(
    () => (state.metadata.selectedScenario as string) || "pet-only"
  );

  // Step 2.8 Review & Submit States
  const [isSubmissionGuideOpen, setIsSubmissionGuideOpen] = useState(false);
  const [submissionGuideIdx, setSubmissionGuideIdx] = useState(0);
  const initialSubmissionChecklist = (state.metadata.submissionChecklistStatus as Record<
    string,
    boolean
  >) || {
    0: false,
    1: false,
    2: false,
    3: false,
    4: false,
    5: false,
    6: false,
  };
  const [submissionChecklistStatus, setSubmissionChecklistStatus] = useState<
    Record<string, boolean>
  >(initialSubmissionChecklist);

  const [submissionSaved, setSubmissionSaved] = useState(state.metadata.submissionSaved === true);
  const [submissionDate, setSubmissionDate] = useState(
    (state.metadata.submissionDate as string) || ""
  );

  // Citations Modal State
  const [isCitationsModalOpen, setIsCitationsModalOpen] = useState(false);

  // Step 2.10 DQ Recording States
  const [dqSaved, setDqSaved] = useState(state.metadata.dqSaved === true);
  const [dqDate, setDqDate] = useState((state.metadata.dqDate as string) || "");
  const [dqCategory, setDqCategory] = useState((state.metadata.dqCategory as string) || "");
  const [dqPost, setDqPost] = useState((state.metadata.dqPost as string) || "");
  const [dqCountry, setDqCountry] = useState((state.metadata.dqCountry as string) || "Pakistan");

  // Step 3.1 Medical Exam States
  const [medSaved, setMedSaved] = useState(state.metadata.med_appt_saved === "true");
  const [medDate, setMedDate] = useState((state.metadata.med_date as string) || "");
  const [medTime, setMedTime] = useState((state.metadata.med_time as string) || "");
  const [medClinic, setMedClinic] = useState((state.metadata.med_clinic as string) || "");
  const [isMedWizardOpen, setIsMedWizardOpen] = useState(false);
  const [medWizardMode, setMedWizardMode] = useState<"service" | "guide" | "">("");
  const [medWizardStep, setMedWizardStep] = useState(0);

  // Step 3.2 Polio Certificate States
  const [polioLaunched, setPolioLaunched] = useState(state.metadata.polio_launched === "true");
  const [polioChecks, setPolioChecks] = useState<boolean[]>(
    (state.metadata.polio_checks as boolean[]) || [false, false, false]
  );
  const [isPolioGuideOpen, setIsPolioGuideOpen] = useState(false);
  const [polioGuideStep, setPolioGuideStep] = useState(0);

  // Step 3.3 Police Clearance Certificate States
  const [pccSaved, setPccSaved] = useState(state.metadata.pcc_saved === "true");

  // States
  const [interviewSaved, setInterviewSaved] = useState(state.metadata.interviewSaved === true);
  const [interviewDate, setInterviewDate] = useState(
    (state.metadata.interviewDate as string) || ""
  );
  const [letterDate, setLetterDate] = useState((state.metadata.letterDate as string) || "");
  const [consulateLocation, setConsulateLocation] = useState(
    (state.metadata.consulateLocation as string) || "Islamabad"
  );

  // Step 3.7 Interview Prep States
  const [isPrepLaunched, setIsPrepLaunched] = useState(state.metadata.isPrepLaunched === "true");
  const [pccReceived, setPccReceived] = useState(state.metadata?.pcc_received === "true");

  // Step 3.8 Interview Day States
  const [isInterviewDayTutOpen, setIsInterviewDayTutOpen] = useState(false);
  const [interviewDayTutIdx, setInterviewDayTutIdx] = useState(0);

  // Step 3.9 Administrative Processing States
  // Step 1.17 Approval Notice States
  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false);
  const [isApprovalGuideOpen, setIsApprovalGuideOpen] = useState(false);
  const [approvalGuideStep, setApprovalGuideStep] = useState(0);
  const [approvalDetails, setApprovalDetails] = useState(() => {
    return (
      state.metadata.approvalDetails || {
        approvalDate: "",
        receiptNumber: "",
        priorityDate: "",
      }
    );
  });
  const [isApprovalSaved, setIsApprovalSaved] = useState(state.metadata.approvalSaved === "true");

  // --- STEP 3.4 (DOCUMENT GATHERING) STATE ---
  const [gatheringStatus, setGatheringStatus] = useState<
    Record<string, "not-started" | "in-progress" | "reviewed">
  >(() => {
    try {
      return JSON.parse(state.metadata?.gathering_status || "{}");
    } catch {
      return {};
    }
  });

  const [isGatheringGuideOpen, setIsGatheringGuideOpen] = useState(false);
  const [selectedGatheringItem, setSelectedGatheringItem] =
    useState<DocumentGatheringItemV3 | null>(null);
  const [gatheringGuideStep, setGatheringGuideStep] = useState(0);

  // --- UTILS & DERIVED ---
  const [pccData, setPccData] = useState({
    receipt: (state.metadata.pcc_receipt as string) || "",
    track: (state.metadata.pcc_track as string) || "",
    date: (state.metadata.pcc_date as string) || "",
  });
  const [isPccOverlayOpen, setIsPccOverlayOpen] = useState(false);
  const [pccOverlayMode, setPccOverlayMode] = useState<"service" | "guide" | "">("");
  const [pccOverlayStep, setPccOverlayStep] = useState(0);

  // Step 3.5 Medical Guide States
  const [isMedicalGuideOpen, setIsMedicalGuideOpen] = useState(false);
  const [medicalGuideIdx, setMedicalGuideIdx] = useState(0);

  // Step 3.6 Courier Registration Guide States
  const [isCourierGuideOpen, setIsCourierGuideOpen] = useState(false);
  const [courierGuideIdx, setCourierGuideIdx] = useState(0);

  // Sync selectedScenario with sponsorshipResult once on load
  useEffect(() => {
    if (sponsorshipResult) {
      if (sponsorshipResult.needsHouseholdMember && sponsorshipResult.needsJointSponsor) {
        setSelectedScenario("pet-hm-js");
      } else if (sponsorshipResult.jointSponsorCount === 2) {
        setSelectedScenario("pet-js2");
      } else if (sponsorshipResult.jointSponsorCount === 1) {
        setSelectedScenario("pet-js1");
      } else if (sponsorshipResult.needsHouseholdMember) {
        setSelectedScenario("pet-hm");
      } else {
        setSelectedScenario("pet-only");
      }
    }
  }, [sponsorshipResult]);

  // Sync household document status with metadata
  useEffect(() => {
    if (state.metadata.hhDocsStatus) {
      setHhDocsStatus(state.metadata.hhDocsStatus as Record<string, string>);
    }
  }, [state.metadata.hhDocsStatus, setHhDocsStatus]);

  // Sync household counts and relationships back to metadata
  useEffect(() => {
    actions.updateMetadata({ jsCount, hhCount, hhRelationships });
  }, [jsCount, hhCount, hhRelationships, actions]);

  // --- SYNC TOOL STATES FROM METADATA ---

  // DQ Recording Sync
  useEffect(() => {
    setDqSaved(state.metadata.dqSaved === true);
    setDqDate(state.metadata.dqDate || "");
    setDqCategory(state.metadata.dqCategory || "");
    setDqPost(state.metadata.dqPost || "");
    setDqCountry(state.metadata.dqCountry || "Pakistan");
  }, [
    state.metadata.dqSaved,
    state.metadata.dqDate,
    state.metadata.dqCategory,
    state.metadata.dqPost,
    state.metadata.dqCountry,
  ]);

  // Medical Exam Sync
  useEffect(() => {
    setMedSaved(state.metadata.med_appt_saved === "true");
    setMedDate(state.metadata.med_date || "");
    setMedTime(state.metadata.med_time || "");
    setMedClinic(state.metadata.med_clinic || "");
  }, [
    state.metadata.med_appt_saved,
    state.metadata.med_date,
    state.metadata.med_time,
    state.metadata.med_clinic,
  ]);

  // Appointment Received Sync
  useEffect(() => {
    setInterviewSaved(state.metadata.interviewSaved === true);
    setInterviewDate(state.metadata.interviewDate || "");
    setLetterDate(state.metadata.letterDate || "");
    setConsulateLocation(state.metadata.consulateLocation || "Islamabad");
  }, [
    state.metadata.interviewSaved,
    state.metadata.interviewDate,
    state.metadata.letterDate,
    state.metadata.consulateLocation,
  ]);

  // Polio Certificate Sync
  useEffect(() => {
    setPolioLaunched(state.metadata.polio_launched === "true");
    if (state.metadata.polio_checks) {
      setPolioChecks(state.metadata.polio_checks as boolean[]);
    }
  }, [state.metadata.polio_launched, state.metadata.polio_checks]);

  // Police Clearance Sync
  useEffect(() => {
    setPccSaved(state.metadata.pcc_saved === "true");
    setPccData({
      receipt: state.metadata.pcc_receipt || "",
      track: state.metadata.pcc_track || "",
      date: state.metadata.pcc_date || "",
    });
    setPccReceived(state.metadata.pcc_received === "true");
  }, [
    state.metadata.pcc_saved,
    state.metadata.pcc_receipt,
    state.metadata.pcc_track,
    state.metadata.pcc_date,
    state.metadata.pcc_received,
  ]);

  // Gathering Checklist Sync
  useEffect(() => {
    if (state.metadata.gathering_status) {
      try {
        setGatheringStatus(JSON.parse(state.metadata.gathering_status));
      } catch {
        console.error("Failed to sync gathering status");
      }
    }
  }, [state.metadata.gathering_status]);

  // Retrieve Medical tool data for Step 3.5 overlay
  const medicalToolData = useMemo(() => {
    if (!chapters) return null;
    for (const ch of chapters) {
      const step = ch.steps?.find((s: any) => s.step_key === "step_3_5");
      if (step?.tool_data) return step.tool_data;
    }
    return null;
  }, [chapters]);

  // Retrieve Courier tool data (search for any step that exposes a courier tool)
  const courierToolData = useMemo(() => {
    if (!chapters) return null;
    for (const ch of chapters) {
      const step = ch.steps?.find((s: any) => s.tool_data?.type === "courier_registration");
      if (step?.tool_data) return step.tool_data;
    }
    return null;
  }, [chapters]);

  const activeStepsInChapter = useMemo(() => {
    if (!currentChapter) return [];
    return getActiveStepsForStage(data, state.currentStage ?? 0, state.metadata, state.filingType);
  }, [data, currentChapter, state.currentStage, state.metadata, state.filingType]);

  // (removed duplicate declarations, see above)

  const [receiptGuideSteps, setReceiptGuideSteps] = React.useState<any[]>([]);
  React.useEffect(() => {
    import("@/data/receipt-guide-steps.json").then((mod) => {
      setReceiptGuideSteps(
        mod.default.map((step: any) => ({
          ...step,
          screenshot: "/assets/images/placeholder-ss.png",
        }))
      );
    });
  }, []);

  const [rcptUiState, setRcptUiState] = React.useState<"waiting" | "register" | "tracked">(
    "waiting"
  );
  const [rcptManual, setRcptManual] = React.useState({
    receipt: "",
    noticeDate: "",
    priorityDate: "",
    caseLabel: "",
  });

  // Sync with metadata on mount
  React.useEffect(() => {
    if (state.metadata?.uscis_receipt_number) {
      setRcptManual((prev) => ({
        ...prev,
        receipt: state.metadata.uscis_receipt_number,
        noticeDate: state.metadata.uscis_notice_date || "",
        priorityDate: state.metadata.uscis_priority_date || "",
      }));

      if (state.metadata.uscis_tracking_enabled) {
        setRcptUiState("tracked");
      }
    }
  }, [
    state.metadata.uscis_notice_date,
    state.metadata.uscis_priority_date,
    state.metadata.uscis_receipt_number,
    state.metadata.uscis_tracking_enabled,
  ]);

  // --- CUSTOM RENDER FOR STEP 11 & 12 ---
  let customRenderer: React.ReactElement | null = null;
  const journeyId: string = state.backendId || (state as any).journeyId || "";
  if (sId === "step_1_15" && currentStep.tool_data) {
    customRenderer = (
      <RegisterReceiptStep
        tool={currentStep.tool_data}
        state={state}
        actions={actions}
        journeyId={journeyId}
      />
    );
  } else if (sId === "step_1_16" && currentStep.tool_data) {
    customRenderer = (
      <StepLockedContent stepKey={sId} state={state} mode="overlay">
        <TrackCaseStatusStep
          tool={currentStep.tool_data}
          state={state}
          actions={actions}
          journeyId={journeyId}
        />
      </StepLockedContent>
    );
  }

  const allActiveSteps = useMemo(
    () => getAllActiveSteps(data, state.metadata, state.filingType),
    [data, state.metadata, state.filingType]
  );

  const globalIdx = allActiveSteps.findIndex((s) => (s.step_key || (s as any).id) === sId);
  const localIdx = activeStepsInChapter.findIndex((s: any) => (s.step_key || s.id) === sId);
  const chapterProg = useMemo(
    () => getStageProgress(data, state.currentStage, state),
    [data, state]
  );

  const prevStep = globalIdx > 0 ? allActiveSteps[globalIdx - 1] : null;
  const nextStep = globalIdx < allActiveSteps.length - 1 ? allActiveSteps[globalIdx + 1] : null;

  // Use the percentage from journeyHelpers to match ChapterView
  const progressPct = chapterProg.pct;

  const nextStepInfo = useMemo(() => {
    if (!nextStep) return null;
    const nsId = nextStep.step_key || (nextStep as any).id;
    const activeChapters = data.chapters || (data as any).stages;
    for (let cIdx = 0; cIdx < activeChapters.length; cIdx++) {
      const activeSteps = getActiveStepsForStage(data, cIdx, state.metadata, state.filingType);
      const lIdx = activeSteps.findIndex((s: any) => (s.step_key || s.id) === nsId);
      if (lIdx !== -1) return { chapterIdx: cIdx, localIdx: lIdx };
    }
    return null;
  }, [nextStep, data, state.metadata, state.filingType]);

  const nextStepLock = useMemo(() => {
    if (!nextStep || !nextStepInfo) return { isLocked: false, requiredPlan: null };
    const nsId = nextStep.step_key || (nextStep as any).id;
    return getStepLockStatus(nsId, effectiveTier, nextStepInfo.chapterIdx, nextStepInfo.localIdx);
  }, [nextStep, nextStepInfo, effectiveTier]);

  const prevStepInfo = useMemo(() => {
    if (!prevStep) return null;
    const psId = prevStep.step_key || (prevStep as any).id;
    const activeChapters = data.chapters || (data as any).stages;
    for (let cIdx = 0; cIdx < activeChapters.length; cIdx++) {
      const activeSteps = getActiveStepsForStage(data, cIdx, state.metadata, state.filingType);
      const lIdx = activeSteps.findIndex((s: any) => (s.step_key || s.id) === psId);
      if (lIdx !== -1) return { chapterIdx: cIdx, localIdx: lIdx };
    }
    return null;
  }, [prevStep, data, state.metadata, state.filingType]);

  const prevStepLock = useMemo(() => {
    if (!prevStep || !prevStepInfo) return { isLocked: false, requiredPlan: null };
    const psId = prevStep.step_key || (prevStep as any).id;
    return getStepLockStatus(psId, effectiveTier, prevStepInfo.chapterIdx, prevStepInfo.localIdx);
  }, [prevStep, prevStepInfo, effectiveTier]);

  useEffect(() => {
    const scrollContainer = document.querySelector(".scrollbar-hide");
    if (scrollContainer) scrollContainer.scrollTop = 0;
  }, [sId]);

  useEffect(() => {
    setIsLocked(state.metadata.filingMethodConfirmed || false);
  }, [state.metadata.filingMethodConfirmed]);

  // Document Vault init (setConfig + reloadDocuments) is now prefetched once, up in
  // RoadmapLayoutEngine via useInitDocumentVault — so uploaded documents are already
  // loaded before this (lazy) step ever mounts. See lib/document-vault/useInitDocumentVault.ts.

  // Disable body scroll when overlays are open
  useEffect(() => {
    if (
      isTutorialOpen ||
      selectedGuideId ||
      showQuiz ||
      isCivilDocGuideOpen ||
      isNvcFeeModalOpen ||
      isCeacModalOpen ||
      isSubmissionGuideOpen ||
      isCitationsModalOpen
    ) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [
    isTutorialOpen,
    selectedGuideId,
    showQuiz,
    isCeacModalOpen,
    isNvcFeeModalOpen,
    isCivilDocGuideOpen,
    isSubmissionGuideOpen,
    isCitationsModalOpen,
  ]);

  const handleSaveNvcFee = async (newData: any) => {
    try {
      await actions.updateMetadata({ nvcFeeStatus: newData });
      setIsNvcFeeModalOpen(false);
      showToast("Payment status saved to your Portal Wallet!", "success");
      // Auto-complete step if both are paid
      if (newData.aos === "Paid" && newData.iv === "Paid") {
        if (!isCompleted) handleToggleComplete();
      }
    } catch (err) {
      console.error("[StepView] Failed to save NVC fee status:", err);
      showToast("Could not save payment status. Please try again.", "error");
    }
  };

  const handleMarkDocReviewed = (docId: string) => {
    if (docGuideContext === "gathering") {
      const next = { ...gatheringDocsStatus, [docId]: "reviewed" };
      actions.updateMetadata({ gatheringDocsStatus: next });
      if (sId === "step_3_6") {
        const tool = currentStep.tool_data;
        if (tool?.doc_gathering) {
          const total = tool.doc_gathering.groups.reduce(
            (acc: number, g: any) => acc + g.items.length,
            0
          );
          const reviewedCount = Object.values(next).filter((s) => s === "reviewed").length;
          if (reviewedCount >= total && !isCompleted) handleToggleComplete();
        }
      }
      return;
    }

    const next = { ...civilDocsStatus, [docId]: "reviewed" };
    actions.updateMetadata({ civilDocsStatus: next });

    // Auto-complete step 2.4 if all are reviewed (except F-4 per-applicant step, where user completes per person)
    if (sId === "step_2_4" && !(normJourneyType === "F4" && isPerApplicant)) {
      const tool = currentStep.tool_data;
      if (tool?.doc_list) {
        const total = tool.doc_list.groups.reduce((acc: number, g: any) => acc + g.items.length, 0);
        const reviewedCount = Object.values(next).filter((s) => s === "reviewed").length;
        if (reviewedCount >= total) {
          if (!isCompleted) handleToggleComplete();
        }
      }
    }
  };

  // Auto-complete step_1_17 when approval notice details are saved
  useEffect(() => {
    if (sId === "step_1_17" && isApprovalSaved && !isCompleted) {
      handleToggleComplete();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sId, isApprovalSaved]);

  // Show doc questionnaire automatically when user visits step_1_2 and it is not completed yet
  useEffect(() => {
    if (sId === "step_1_2" && !isDocQuestionnaireCompleted) {
      setShowDocQuestionnaire(true);
    }
  }, [sId, isDocQuestionnaireCompleted]);

  const handleNavigate = (stepId: string) => {
    // Sequential navigation guard: Step 1.1 -> Step 1.2
    if (stepId === "step_1_2" && !state.completedSteps.has("step_1_1")) {
      setShowPrerequisiteModal(true);
      return;
    }
    const activeChapters = data.chapters || (data as any).stages;
    for (let sIdx = 0; sIdx < activeChapters.length; sIdx++) {
      const spIdx = activeChapters[sIdx].steps.findIndex(
        (s: any) => (s.step_key || s.id) === stepId
      );
      if (spIdx !== -1) {
        // A new step starts with its next person still to do (picked in render).
        onSelectApplicant?.(null);
        actions.setStage(sIdx);
        actions.setCurrentStep(spIdx);
        return;
      }
    }
  };

  const handleSaveApUpdate = (newData: any) => {
    actions.updateMetadata({ apUpdateStatus: newData });
    setIsApUpdateModalOpen(false);
    showToast("AP status saved!", "success");
  };

  const renderDocActionModal = () => {
    return (
      <DocActionModal
        isOpen={docActionModal.isOpen}
        onClose={() => setDocActionModal({ ...docActionModal, isOpen: false })}
        docActionModal={docActionModal}
        setDocActionModal={setDocActionModal}
        plan={plan}
        docActionUpgradeFeature={upgradeModalFeature}
        setDocActionUpgradeFeature={setUpgradeModalFeature}
        sId={sId}
      />
    );
  };

  const getCitations = () => {
    return (
      (currentStep as any)?.citations ||
      (currentStep as any)?.guide_data?.citations ||
      (currentStep as any)?.tool_data?.citations ||
      []
    );
  };

  const renderCitationsSection = () => {
    const citations = getCitations();
    if (!citations || citations.length === 0) return null;

    return (
      <div className="animate-in fade-in mx-auto mt-2.5 mb-2.5 w-full max-w-[660px] px-4 duration-500 sm:mt-4 sm:mb-7 sm:px-6 md:px-8">
        <button
          onClick={() => setIsCitationsModalOpen(true)}
          className="hover:border-primary group flex w-full cursor-pointer items-center justify-between rounded-[20px] border border-border bg-card/80 p-5 text-left shadow-xs backdrop-blur-xs transition-all hover:bg-card sm:p-6"
        >
          <div className="flex items-center gap-2">
            <Book
              className="text-primary h-[16px] w-[16px] shrink-0 transition-transform group-hover:scale-110"
              strokeWidth={2.5}
            />
            <span className="group-hover:text-primary text-[12px] font-bold tracking-wider text-foreground/80 uppercase transition-colors">
              Official References & Citations
            </span>
          </div>
          <ExternalLink
            className="group-hover:text-primary ml-3 h-4 w-4 shrink-0 text-muted-foreground transition-colors"
            strokeWidth={2}
          />
        </button>
      </div>
    );
  };

  const renderToolStep = () => {
    const tool = currentStep.tool_data as any;
    if (!tool) return null;

    if (tool.type === "awaiting_review") {
      return <AwaitingReviewStep data={tool} />;
    }

    if (tool.type === "awaiting_decision") {
      return <AwaitingDecisionTool tool={tool} />;
    }

    if (tool.notice_types) {
      return (
        <NoticeTriageTool
          tool={tool}
          state={state}
          actions={actions}
          guard={stepEntitlement.guard}
        />
      );
    }

    // Theme detection based on icon or ID
    const isBeneficiaryTheme =
      tool.launch_module?.icon === "user" || sId === "step_1_5" || sId === "step_1_2_b";
    const accentColor = "#2f6fd4";
    // const accentColor = isBeneficiaryTheme ? "#0f7373" : "#2f6fd4";
    // Background colour: explicit bg_color wins, then beneficiary/default theme
    const launchBg = tool.launch_module?.bg_color ?? (isBeneficiaryTheme ? "#12192e" : "#0e1e38");

    // Accent stripe: data-driven via stripe_variant
    const stripeGradient =
      tool.launch_module?.stripe_variant === "gold"
        ? "linear-gradient(90deg, #2f6fd4 0%, #d4a82f 55%, transparent 100%)"
        : tool.launch_module?.stripe_variant === "green"
          ? "linear-gradient(90deg, #2f6fd4 0%, #15744f 60%, transparent 100%)"
          : isBeneficiaryTheme
            ? "linear-gradient(90deg, #2f6fd4 0%, #20a8a8 55%, transparent 100%)"
            : "linear-gradient(90deg, #2f6fd4 0%, #6aa8f0 60%, transparent 100%)";

    const IconComponent =
      tool.launch_module?.icon === "form"
        ? FileText
        : tool.launch_module?.icon === "calc"
          ? Scale
          : tool.launch_module?.icon === "search"
            ? Search
            : tool.launch_module?.icon === "user"
              ? User
              : tool.launch_module?.icon === "shield"
                ? ShieldCheck
                : tool.launch_module?.icon === "portal"
                  ? ExternalLink
                  : tool.launch_module?.icon === "upload"
                    ? Upload
                    : tool.launch_module?.icon === "payment"
                      ? CreditCard
                      : tool.launch_module?.icon === "mail"
                        ? Mail
                        : tool.launch_module?.icon === "file"
                          ? FileText
                          : tool.launch_module?.icon === "check"
                            ? CheckSquare
                            : CheckCircle;

    return (
      <div className="animate-in fade-in slide-in-from-bottom-4 flex min-h-full w-full flex-col items-center duration-740">
        {/* Chapter 1 case strength — side panel + inline step alerts (all in one) */}
        <Chapter1HealthPanel
          currentStep={currentStep}
          chapters={chapters}
          state={state}
          uploadedDocuments={uploadedDocuments}
          checkerRegistry={registry}
        />

        {/* Page Shell */}
        <div className={JOURNEY_STEP_SHELL}>
          {/* Step Header */}
          <StepHeader
            stepNumber={localIdx + 1}
            chapterNumber={currentChapter?.chapter_number || state.currentStage + 1}
            chapterName={currentChapter?.chapter_name || currentChapter?.name || ""}
            stepName={currentStep.step_name}
            stepDescription={currentStep.step_description}
            isBeneficiaryTheme={isBeneficiaryTheme}
          />

          {/* F-4 per-applicant step: who this step is for, with each person's status
              (step_2_3 embeds its own picker in the launch module). Steps whose tool has
              its own per-person card (wait docs, CSPA, civil docs) mark people done there;
              every other per-person step marks them done here. Joining later is set only
              in Family Members, never per step. */}
          {isPerApplicant && !(sId === "step_2_3" && tool?.launch_module) && (
            <div className="mx-auto mb-4 w-full max-w-[680px] rounded-2xl border border-border bg-muted/40 p-4 shadow-xs dark:bg-muted/25">
              <ApplicantSubtaskList
                step={currentStep}
                applicants={activeApplicants}
                progress={state.applicantProgressByStep[sId]}
                selectedApplicantId={selectedApplicant?.id ?? null}
                onSelectApplicant={(id) => onSelectApplicant?.(id)}
                headerLabel={t("journeyApplicants.whoThisStepIsFor")}
                variant="circles"
              />
              {selectedApplicant &&
                actions.setApplicantStepStatus &&
                !toolHasOwnPersonActions(tool, sId) && (
                <ApplicantStepActions
                  step={currentStep}
                  applicant={selectedApplicant}
                  applicants={activeApplicants}
                  progress={state.applicantProgressByStep[sId]}
                  onSelectApplicant={(id) => onSelectApplicant?.(id)}
                  onMarkDone={async () =>
                    !!(await actions.setApplicantStepStatus!(sId, selectedApplicant.id, "done"))
                  }
                  onReopen={async () =>
                    !!(await actions.setApplicantStepStatus!(sId, selectedApplicant.id, "todo"))
                  }
                />
              )}
            </div>
          )}

          {/* Entitlement Banner — shown when step features are locked for current plan */}
          <StepEntitlementBanner stepKey={sId} state={state} />

          {/* UpgradeModal — triggered by stepEntitlement.guard() when user clicks locked content */}
          {stepEntitlement.upgradeModalFeature && (
            <UpgradeModal
              feature={stepEntitlement.upgradeModalFeature}
              currentTier={effectiveTier}
              onClose={stepEntitlement.closeUpgradeModal}
            />
          )}

          {/* Companion Context Badge (Step 5 Specific) */}
          {/* {(sId === "step_1_5" || sId === "step_1_2_b") && (
            <div className="mb-6 flex items-center gap-[9px]">
              <div className="h-px flex-1 bg-linear-to-r from-[#d0e4f7] to-transparent" />
              <div className="inline-flex items-center gap-[6px] rounded-full border border-[#9fd8d8] bg-[#e6f6f6] px-[13px] py-[5px]">
                <span className="h-[5px] w-[5px] rounded-full bg-[#0f7373]" />
                <span className="text-[11px] font-semibold tracking-[0.04em] text-[#0f7373]">
                  Companion form to I-130 · Beneficiary spouse focus
                </span>
              </div>
              <div className="h-px flex-1 bg-linear-to-l from-[#d0e4f7] to-transparent" />
            </div>
          )} */}

          {/* Meta Chips */}
          {(tool.chips || currentStep.chips) && (
            <div className="mb-3.5 flex flex-wrap gap-[7px] sm:mb-8">
              {(tool.chips || currentStep.chips).map((chip: any, i: number) => (
                <span
                  key={i}
                  className={`rounded-full border px-[12px] py-[5px] text-[11px] font-semibold tracking-[0.06em] uppercase ${
                    chip.type === "med"
                      ? "border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-800/50 dark:bg-teal-950/40 dark:text-teal-300"
                      : chip.type === "pcc" || chip.type === "nvc" || chip.type === "purple"
                        ? "border-[var(--rv-ch1-chip-border)] bg-[var(--rv-ch1-chip-bg)] text-[var(--rv-ch1-chip-text)]"
                        : chip.type === "book" ||
                            chip.type === "remind" ||
                            chip.type === "compliance" ||
                            chip.type === "track" ||
                            chip.type === "pending" ||
                            chip.type === "timeline" ||
                            chip.type === "sky"
                          ? "border-[var(--rv-ch3-chip-border)] bg-[var(--rv-ch3-chip-bg)] text-[var(--rv-ch3-chip-text)]"
                          : chip.type === "waiting" ||
                              chip.type === "gold" ||
                              chip.type === "pay" ||
                              chip.type === "amber"
                            ? "border-amber-300/70 bg-amber-50 text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-200"
                            : chip.type === "role" || chip.role === "role"
                              ? isBeneficiaryTheme
                                ? "border-emerald-300/70 bg-emerald-50 text-emerald-800 dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-200"
                                : "text-primary border-primary/30 bg-primary/10"
                              : chip.type === "tool" || chip.tool === "tool"
                                ? "border-[var(--rv-ch1-chip-border)] bg-[var(--rv-ch1-chip-bg)] text-[var(--rv-ch1-chip-text)]"
                                : chip.type === "final" || chip.type === "green"
                                  ? "border-emerald-300/70 bg-emerald-50 text-emerald-800 dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-200"
                                  : chip.type === "uscis" ||
                                      chip.uscis === "uscis" ||
                                      chip.type === "path"
                                    ? "border-orange-300/70 bg-orange-50 text-orange-800 dark:border-orange-800/50 dark:bg-orange-950/40 dark:text-orange-200"
                                    : "border-border bg-muted/50 text-muted-foreground"
                  }`}
                >
                  {chip.label}
                </span>
              ))}
            </div>
          )}

          {/* ALERT NOTE (Step 3 SPECIFIC) */}
          {tool.alert_note && (
            <div className="padding-12 mb-[28px] flex items-center gap-[10px] rounded-[10px] border border-amber-300/70 bg-amber-50 px-[16px] py-[12px] dark:border-amber-800/50 dark:bg-amber-950/30">
              {/* <Zap className="h-4 w-4 text-amber-500" /> */}
              <div className="text-[13px] leading-normal text-amber-800 dark:text-amber-200">{tool.alert_note}</div>
            </div>
          )}

          {/* Return Note (Success Banner) */}
          {isLaunched && (
            <div className="animate-in slide-in-from-top-2 mb-[20px] flex items-start gap-[12px] rounded-[10px] border border-emerald-300/70 bg-emerald-50 p-[14px_18px] duration-300 dark:border-emerald-800/50 dark:bg-emerald-950/30">
              <div className="mt-[1px] shrink-0 text-[15px] text-emerald-700 dark:text-emerald-300">✓</div>
              <div className="flex-1">
                <div className="mb-[2px] text-[13px] font-semibold text-emerald-700 dark:text-emerald-300">
                  {tool.launch_module?.return_note?.title}
                </div>
                <div className="text-[12px] leading-normal text-muted-foreground">
                  {tool.launch_module?.return_note?.body || "Complete the process and return here."}
                </div>
              </div>
            </div>
          )}

          {/* SPONSORSHIP CALCULATOR TOOL RENDERING */}
          {tool.type === "sponsorship_calculator" && (
            <SponsorshipModule
              sponsorshipResult={sponsorshipResult}
              onOpenCalc={() => {
                if (!stepEntitlement.guard()) return;
                onLaunchTool?.("sponsorship_calculator", sId);
              }}
              tool={tool}
              guard={stepEntitlement.guard}
            />
          )}

          {/* F-4 PRIORITY DATE WAIT & VISA BULLETIN TRACKER */}
          {tool.type === "priority_date_wait" && (
            <PriorityDateWaitTool
              tool={tool}
              state={state}
              actions={actions}
              guard={stepEntitlement.guard}
            />
          )}

          {/* F-4 WAIT-PERIOD FAMILY & LIFE EVENT UPDATES */}
          {tool.type === "f4_family_updates" && (
            <FamilyUpdatesTool
              tool={tool}
              state={state}
              actions={actions}
              guard={stepEntitlement.guard}
            />
          )}

          {/* F-4 WAIT-PERIOD PASSPORTS & CIVIL RECORDS VALIDITY */}
          {tool.type === "f4_wait_docs" && selectedApplicant && (
            <WaitDocsValidityTool
              tool={tool}
              currentStep={currentStep as any}
              state={state}
              actions={actions}
              applicant={selectedApplicant}
              visibleApplicants={visibleStepApplicants}
              onSelectApplicant={onSelectApplicant}
              guard={stepEntitlement.guard}
            />
          )}

          {/* F-4 DERIVATIVE CHILD AGE WATCH (CSPA PREFERENCE FORMULA) */}
          {tool.type === "f4_cspa_watch" && selectedApplicant && (
            <CspaWatchTool
              tool={tool}
              currentStep={currentStep as any}
              state={state}
              actions={actions}
              applicant={selectedApplicant}
              visibleApplicants={visibleStepApplicants}
              onSelectApplicant={onSelectApplicant}
              guard={stepEntitlement.guard}
            />
          )}

          {/* DQ RECORDING TOOL RENDERING */}
          {tool.type === "dq_recording" && (
            <DqRecordingTool
              tool={tool}
              actions={actions}
              dqState={{
                dqSaved,
                setDqSaved,
                dqDate,
                setDqDate,
                dqCategory,
                setDqCategory,
                dqPost,
                setDqPost,
                dqCountry,
                setDqCountry,
              }}
              guard={stepEntitlement.guard}
            />
          )}

          {/* INTERVIEW SCHEDULING (Step 2.11 SPECIFIC) */}
          {tool.type === "interview_scheduling" && (
            <InterviewSchedulingTool
              tool={tool}
              state={state}
              actions={actions}
              guard={stepEntitlement.guard}
              metadata={state.metadata}
            />
          )}

          {tool.type === "approval_notice" && (
            <ApprovalNoticeTool
              tool={tool}
              state={state}
              actions={actions}
              approvalState={{
                isApprovalModalOpen,
                setIsApprovalModalOpen,
                isApprovalGuideOpen,
                setIsApprovalGuideOpen,
                approvalGuideStep,
                setApprovalGuideStep,
                approvalDetails,
                setApprovalDetails,
                isApprovalSaved,
                setIsApprovalSaved,
              }}
              guard={stepEntitlement.guard}
              onBack={onBack}
              onSelectChapter={onSelectChapter}
              onSelectStep={onSelectStep}
            />
          )}

          {tool.type === "appointment_received" && (
            <AppointmentReceivedTool
              tool={tool}
              actions={actions}
              interviewState={{
                interviewSaved,
                setInterviewSaved,
                interviewDate,
                setInterviewDate,
                letterDate,
                setLetterDate,
                consulateLocation,
                setConsulateLocation,
              }}
              state={state}
              guard={stepEntitlement.guard}
            />
          )}

          {tool.type === "medical_exam" && (
            <StepLockedContent stepKey={sId} state={state} mode="overlay">
              <MedicalExamTool
                tool={tool}
                actions={actions}
                medState={{
                  medSaved,
                  setMedSaved,
                  medDate,
                  setMedDate,
                  medTime,
                  setMedTime,
                  medClinic,
                  setMedClinic,
                  isMedWizardOpen,
                  setIsMedWizardOpen,
                  medWizardStep,
                  setMedWizardStep,
                  medWizardMode,
                  setMedWizardMode,
                }}
                state={state}
                guard={stepEntitlement.guard}
              />
            </StepLockedContent>
          )}

          {tool.type === "polio_certificate" && (
            <StepLockedContent stepKey={sId} state={state} mode="overlay">
              <PolioCertificateTool
                tool={tool}
                actions={actions}
                polioState={{
                  polioLaunched,
                  setPolioLaunched,
                  isPolioGuideOpen,
                  setIsPolioGuideOpen,
                  polioGuideStep,
                  setPolioGuideStep,
                  polioChecks,
                  setPolioChecks,
                }}
                state={state}
                guard={stepEntitlement.guard}
              />
            </StepLockedContent>
          )}

          {tool.type === "police_clearance" && (
            <PoliceClearanceTool
              tool={tool}
              actions={actions}
              pccState={{
                pccSaved,
                setPccSaved,
                pccReceived,
                setPccReceived,
                pccData,
                setPccData,
                isPccOverlayOpen,
                setIsPccOverlayOpen,
                pccOverlayStep,
                setPccOverlayStep,
                pccOverlayMode,
                setPccOverlayMode,
              }}
              openUploadModal={openUploadModal}
              setActiveUploadId={setActiveUploadId}
              setActiveUploadType={setActiveUploadType}
              uploadedDocuments={uploadedDocuments}
              state={state}
              guard={stepEntitlement.guard}
            />
          )}

          {/* FINANCIAL CHECKLIST (Step 2.6 SPECIFIC) */}
          {tool.type === "financial_checklist" && (
            // <StepLockedContent stepKey={sId} mode="overlay">
            <FinancialChecklistTool
              selectedScenario={selectedScenario}
              setSelectedScenario={setSelectedScenario}
              financialDocsStatus={financialDocsStatus}
              uploadedDocuments={uploadedDocuments}
              isReloadingDocs={isReloadingDocs}
              isDeletingIds={isDeletingIds}
              openUploadModal={guardedOpenUploadModal}
              setActiveUploadId={setActiveUploadId}
              setActiveUploadType={setActiveUploadType}
              setDocActionModal={setDocActionModal}
              updateMetadata={actions.updateMetadata}
              setActiveFinancialDoc={setActiveFinancialDoc}
              setIsFinancialDocGuideOpen={guardedSetIsFinancialDocGuideOpen}
              guard={stepEntitlement.guard}
              onPreview={(uploadedDocId) =>
                window.open(`/api/documents/${uploadedDocId}/download`, "_blank")
              }
              onDelete={(id, name) => setDocumentToDelete({ id, name })}
              tool={tool}
            />
            // </StepLockedContent>
          )}

          {/* HOUSEHOLD MEMBER BUILDER (Step 2.7 SPECIFIC) */}
          {tool.type === "household_member" && (
            <HouseholdSponsorshipTool
              hhCount={hhCount}
              jsCount={jsCount}
              hhRelationships={hhRelationships}
              hhDocsStatus={hhDocsStatus}
              setHhCount={setHhCount}
              setJsCount={setJsCount}
              setHhRelationships={setHhRelationships}
              setHhDocsStatus={setHhDocsStatus}
              updateMetadata={actions.updateMetadata}
              guard={stepEntitlement.guard}
              setUseCeacGuideData={setUseCeacGuideData}
              setTutorialIdx={setTutorialIdx}
              setIsTutorialOpen={setIsTutorialOpen}
              setTutorialPath={setTutorialPath}
              currentStep={currentStep}
              openUploadModal={openUploadModal}
              setActiveUploadId={setActiveUploadId}
              setActiveUploadType={setActiveUploadType}
              setActiveHhDoc={setActiveHhDoc}
              setIsHhDocGuideOpen={setIsHhDocGuideOpen}
              setDocActionModal={setDocActionModal}
              uploadedDocuments={uploadedDocuments}
              isReloadingDocs={isReloadingDocs}
              isDeletingIds={isDeletingIds}
              onPreview={(uploadedDocId) =>
                window.open(`/api/documents/${uploadedDocId}/download`, "_blank")
              }
              onDelete={(id, name) => setDocumentToDelete({ id, name })}
            />
          )}

          {tool.type === "submission_review" && (
            <div className="relative">
              <SubmissionReviewTool
                tool={tool}
                submissionChecklistStatus={submissionChecklistStatus}
                setSubmissionChecklistStatus={setSubmissionChecklistStatus}
                setSubmissionGuideIdx={setSubmissionGuideIdx}
                setIsSubmissionGuideOpen={(open) => {
                  if (!plan.canUse("step_guides")) {
                    setUpgradeModalFeature("step_guides");
                    return;
                  }
                  setIsSubmissionGuideOpen(open);
                }}
                submissionSaved={submissionSaved}
                submissionDate={submissionDate}
                isStatusLocked={!plan.canUse("tracker_reminders")}
                onLockedClick={() => setUpgradeModalFeature("tracker_reminders")}
                onSave={(data) => {
                  if (!plan.canUse("tracker_reminders")) {
                    setUpgradeModalFeature("tracker_reminders");
                    return;
                  }
                  setSubmissionSaved(data.saved);
                  setSubmissionDate(data.date);
                  actions.updateMetadata({
                    submissionSaved: data.saved,
                    submissionDate: data.date,
                  });
                }}
                guard={stepEntitlement.guard}
              />
            </div>
          )}

          {/* AWAITING NVC REVIEW (Step 2.9 SPECIFIC) */}
          {tool.type === "awaiting_review" && <AwaitingReviewStep data={tool} />}

          {/* AWAITING USCIS DECISION AFTER RESPONSE (step_1_23) */}
          {tool.type === "awaiting_decision" && <AwaitingDecisionTool tool={tool} />}

          {/* GATHER ORIGINAL DOCUMENTS (Step 3.6) */}
          {tool.type === "gathering_checklist" &&
            (() => {
              const rawGroups = tool.doc_gathering?.groups || [];
              // const personalizedGroups = rawGroups.map((group: any) => {
              //   const filteredItems = group.items.filter((item: any) => {
              //     const docDefId = mapDocumentNameToId(item.title);
              //     // If it maps to misc-document or is not in the system's known documents, it is a general checklist item.
              //     // Always show it so the user sees all checklist items.
              //     if (docDefId === "misc-document" || !ALL_DOCUMENTS.some((d) => d.id === docDefId)) {
              //       return true;
              //     }
              //     // Otherwise, it represents an uploadable document. Only show if required for the user's specific scenario.
              //     return requiredDocuments.some((rd) => rd.id === docDefId);
              //   });
              //   return { ...group, items: filteredItems };
              // }).filter((group: any) => group.items.length > 0);

              return (
                <DocListSection
                  groups={rawGroups}
                  docsStatus={gatheringStatus}
                  uploadedDocuments={uploadedDocuments}
                  isDeletingIds={isDeletingIds}
                  isReloadingDocs={isReloadingDocs}
                  getVaultId={(item) => mapDocumentNameToId(item.title)}
                  findVaultDoc={(item, docs) =>
                    findVaultDocForItem(item.title, mapDocumentNameToId(item.title), docs)
                  }
                  progressLabel="packed"
                  onItemClick={(item) => {
                    setDocActionModal({
                      isOpen: true,
                      doc: { ...item, name: item.title },
                      title: item.title,
                      subtitle: item.sub,
                      onReadGuide: () => {
                        setSelectedGatheringItem(item as unknown as DocumentGatheringItemV3);
                        setIsGatheringGuideOpen(true);
                        if (
                          !gatheringStatus[item.id] ||
                          gatheringStatus[item.id] === "not-started"
                        ) {
                          setGatheringStatus((prev: any) => ({
                            ...prev,
                            [item.id]: "in-progress",
                          }));
                        }
                      },
                      onUpload: () => {
                        if (!stepEntitlement.guard()) return;
                        const defId = mapDocumentNameToId(item.title);
                        if (!ALL_DOCUMENTS.find((d) => d.id === defId)) {
                          console.warn(
                            "[upload] Unknown documentDefId:",
                            defId,
                            "for:",
                            item.title
                          );
                          return;
                        }
                        setActiveUploadId(item.id);
                        setActiveUploadType("doc");
                        openUploadModal(defId);
                      },
                    });
                  }}
                  onPreview={(uploadedDocId) =>
                    window.open(`/api/documents/${uploadedDocId}/download`, "_blank")
                  }
                  onDelete={(id, name) => setDocumentToDelete({ id, name })}
                />
              );
            })()}

          {/* DOCUMENT CHECKLIST (Step 3.7 SPECIFIC) */}
          {tool.type === "document_checklist" && (
            <DocumentChecklistTool journeyId={journeyId} journeyType={data.journey_type} />
          )}

          {/* ATTEND MEDICAL EXAM (Step 3.5 SPECIFIC) */}
          {tool.type === "medical_exam_guide" && (
            <MedicalExamGuideTool
              tool={tool}
              setMedicalGuideIdx={setMedicalGuideIdx}
              setIsMedicalGuideOpen={setIsMedicalGuideOpen}
              guard={stepEntitlement.guard}
            />
          )}

          {/* COURIER REGISTRATION (Step 3.6 SPECIFIC) */}
          {tool.type === "courier_registration" && (
            <CourierRegistrationTool
              tool={tool}
              courierCredentials={courierCredentials}
              setCourierGuideIdx={setCourierGuideIdx}
              setIsCourierGuideOpen={setIsCourierGuideOpen}
              setWalletPortalType={setWalletPortalType}
              setIsWalletViewOpen={setIsWalletViewOpen}
              setWalletMode={setWalletMode}
              setIsWalletFormOpen={setIsWalletFormOpen}
              guard={stepEntitlement.guard}
            />
          )}

          {/* INTERVIEW PREP CONTENT (Step 3.7 SPECIFIC) */}
          {tool.type === "interview_prep" && (
            <InterviewPrepTool
              tool={tool}
              isPrepLaunched={isPrepLaunched}
              setIsPrepLaunched={setIsPrepLaunched}
              guard={stepEntitlement.guard}
              journeyId={journeyId}
              journeyTier={
                state?.subscriptionTier ?? (state as any)?.subscription_tier ?? plan.tier
              }
              plan={plan}
            />
          )}

          {/* INTERVIEW DAY CONTENT (Step 3.8 SPECIFIC) */}
          {tool.type === "interview_day" && (
            <InterviewDayTool
              tool={tool}
              setInterviewDayTutIdx={setInterviewDayTutIdx}
              setIsInterviewDayTutOpen={setIsInterviewDayTutOpen}
              guard={stepEntitlement.guard}
            />
          )}

          {/* INTERVIEW OUTCOME CONTENT (Step 3.9 SPECIFIC) */}
          {tool.type === "interview_outcome" && (
            <InterviewOutcomeTool
              tool={tool}
              state={state}
              actions={actions}
              guard={stepEntitlement.guard}
            />
          )}
          {/* VISA ISSUANCE CONTENT (Step 3.10 SPECIFIC) */}
          {tool.type === "visa_issuance" && (
            <TrackVisaIssuanceTool
              tool={tool}
              state={state}
              actions={actions}
              guard={stepEntitlement.guard}
            />
          )}
          {/* INPUT 221(g) CONTENT (Step 3.10b SPECIFIC) */}
          {tool.type === "input_221g" && (
            <Input221gTool
              tool={tool}
              state={state}
              actions={actions}
              guard={stepEntitlement.guard}
            />
          )}

          {/* RESPOND TO 221(g) CONTENT (Step 3.11 SPECIFIC) */}
          {tool.type === "respond_221g" && (
            <Respond221gTool
              tool={tool}
              state={state}
              actions={actions}
              guard={stepEntitlement.guard}
              setDocActionModal={setDocActionModal}
              openUploadModal={openUploadModal}
              setActiveUploadId={setActiveUploadId}
              setActiveUploadType={setActiveUploadType}
            />
          )}

          {/* ADMINISTRATIVE PROCESSING CONTENT (Step 3.9 SPECIFIC) */}
          {tool.type === "adm_processing" && (
            <AdministrativeProcessingTool
              tool={tool}
              state={state}
              actions={actions}
              guard={stepEntitlement.guard}
            />
          )}

          {/* FALLBACK FOR DOC LISTS (Step 2.4) */}
          {tool.doc_list &&
            (() => {
              const rawGroups = tool.doc_list.groups || [];
              const isF4CivilDocsPerApplicant =
                normJourneyType === "F4" &&
                sId === "step_2_4" &&
                isPerApplicant &&
                !!selectedApplicant;
              const personalizedGroups =
                isF4CivilDocsPerApplicant && selectedApplicant
                  ? filterCivilDocGroupsForApplicant(rawGroups, selectedApplicant)
                  : rawGroups
                      .map((group: any) => {
                        const filteredItems = group.items.filter((item: any) => {
                          const docDefId = mapDocumentNameToId(item.title);
                          return requiredDocuments.some((rd) => rd.id === docDefId);
                        });
                        return { ...group, items: filteredItems };
                      })
                      .filter((group: any) => group.items.length > 0);

              const requiredGroupItems =
                personalizedGroups.find((g: any) => g.id === "required")?.items || [];
              const preparedRequiredCount = requiredGroupItems.filter((item: any) => {
                if (civilDocsStatus[item.id] === "reviewed") return true;
                return Boolean(
                  findVaultDocForItem(
                    item.title,
                    mapDocumentNameToId(item.title),
                    uploadedDocuments,
                    isF4CivilDocsPerApplicant && selectedApplicant ? selectedApplicant.id : null
                  )
                );
              }).length;

              return (
                <>
                  {isF4CivilDocsPerApplicant && selectedApplicant && (
                    <CivilDocsApplicantTracker
                      currentStep={currentStep as any}
                      state={state}
                      actions={actions}
                      applicant={selectedApplicant}
                      visibleApplicants={visibleStepApplicants}
                      requiredCount={requiredGroupItems.length}
                      preparedRequiredCount={preparedRequiredCount}
                      onSelectApplicant={onSelectApplicant}
                      guard={stepEntitlement.guard}
                    />
                  )}
                  <DocListSection
                    groups={personalizedGroups}
                    docsStatus={civilDocsStatus}
                    uploadedDocuments={uploadedDocuments}
                    isDeletingIds={isDeletingIds}
                    isReloadingDocs={isReloadingDocs}
                    getVaultId={(item) => mapDocumentNameToId(item.title)}
                    findVaultDoc={(item, docs) =>
                      findVaultDocForItem(
                        item.title,
                        mapDocumentNameToId(item.title),
                        docs,
                        isF4CivilDocsPerApplicant && selectedApplicant ? selectedApplicant.id : null
                      )
                    }
                    showTags={true}
                    onItemClick={(item) => {
                      setDocActionModal({
                        isOpen: true,
                        doc: { ...item, name: item.title },
                        title: item.title,
                        subtitle: item.sub,
                        onReadGuide: () => {
                          if (!stepEntitlement.guard()) return;
                          setActiveCivilDoc(item);
                          setDocGuideContext("civil");
                          setIsCivilDocGuideOpen(true);
                        },
                        onUpload: () => {
                          if (!stepEntitlement.guard()) return;
                          const defId = mapDocumentNameToId(item.title);
                          const matchedDef = ALL_DOCUMENTS.find((d) => d.id === defId);
                          if (!matchedDef) {
                            console.warn(
                              "[upload] Unknown documentDefId:",
                              defId,
                              "for:",
                              item.title
                            );
                            return;
                          }
                          const targetApplicantId =
                            isF4CivilDocsPerApplicant &&
                            selectedApplicant &&
                            !isVaultDefinitionCaseShared(matchedDef)
                              ? selectedApplicant.id
                              : null;
                          setActiveUploadId(item.id);
                          setActiveUploadType("doc");
                          openUploadModal(defId, undefined, targetApplicantId);
                        },
                      });
                    }}
                    onPreview={(uploadedDocId) =>
                      window.open(`/api/documents/${uploadedDocId}/download`, "_blank")
                    }
                    onDelete={(id, name) => setDocumentToDelete({ id, name })}
                  />
                </>
              );
            })()}

          {/* MEDICAL BOOKING TOOL RENDERING — replaces generic launch_module tile.
              Mirrors journey-spouse/StepView so the two journeys render the same
              JourneyServiceModule card (Rahvana Service / Book Myself). */}
          {tool.type === "medical_booking" &&
            (() => {
              const record =
                serviceStatus.medicalRecord ??
                (serviceStatus.loading
                  ? ((state.metadata?.medicalBooking as JourneyServiceRecord) ?? null)
                  : null);

              const locked = isJourneyRequestLocked(record);

              return (
                <MedicalBookingModule
                  tool={tool}
                  record={record}
                  locked={locked}
                  journeyTier={state?.subscriptionTier}
                  onOpen={() => {
                    if (locked) return; // one active booking per journey
                    if (!stepEntitlement.guard()) return; // journey-tier access gate (no credits)
                    onLaunchTool?.("medical_appointment", sId);
                  }}
                />
              );
            })()}

          {/* PCC FILING TOOL RENDERING */}
          {tool.type === "pcc_filing" &&
            (() => {
              const record =
                serviceStatus.pccRecord ??
                (serviceStatus.loading
                  ? ((state.metadata?.pccFiling as JourneyServiceRecord) ?? null)
                  : null);

              const locked = isPccRequestLocked(record);

              return (
                <PccFilingModule
                  tool={tool}
                  record={record}
                  locked={locked}
                  journeyTier={state?.subscriptionTier}
                  onOpen={() => {
                    if (locked) return; // one active PCC application per journey
                    if (!stepEntitlement.guard()) return;
                    onLaunchTool?.("police_verification", sId);
                  }}
                  onMarkReceived={() => {
                    if (!record) return;
                    const receivedAt = new Date().toISOString().slice(0, 10);
                    actions.updateMetadata({
                      pccFiling: { ...record, status: "received", receivedAt },
                    });
                    if (serviceStatus.activePccRow?.id) {
                      patchPccReceived(serviceStatus.activePccRow.id, receivedAt).then(() =>
                        serviceStatus.refetch()
                      );
                    }
                  }}
                />
              );
            })()}

          {/* PRIMARY LAUNCH MODULE */}
          {tool.launch_module &&
            tool.type !== "sponsorship_calculator" &&
            tool.type !== "medical_booking" &&
            tool.type !== "pcc_filing" &&
            tool.type !== "submission_review" &&
            tool.type !== "interview_prep" &&
            tool.type !== "interview_day" &&
            tool.type !== "adm_processing" &&
            tool.type !== "courier_registration" && (
              <div
                className={`relative mb-[20px] overflow-hidden rounded-[16px] ${isChapter1 ? "border" : isChapter2 ? "border border-[var(--rv-ch2)] bg-[var(--rv-ch2-module-bg)]" : "border border-white/7 bg-[var(--rv-launch-navy)]"}`}
                style={
                  isChapter1
                    ? {
                        backgroundColor: "var(--rv-ch1-module-bg)",
                        borderColor: "var(--rv-ch1)",
                      }
                    : isChapter2
                      ? {
                          backgroundColor: "var(--rv-ch2-module-bg)",
                          borderColor: "var(--rv-ch2)",
                        }
                      : { backgroundColor: launchBg }
                }
              >
                {/* Accent Stripe */}
                <div
                  className="absolute top-0 right-0 left-0 h-[2px] opacity-70"
                  style={{
                    background: isChapter1
                      ? "linear-gradient(90deg, var(--rv-ch1) 0%, var(--rv-ch1-module-bg) 100%)"
                      : isChapter2
                        ? "linear-gradient(90deg, var(--rv-ch2) 0%, var(--rv-ch2-module-bg) 100%)"
                        : stripeGradient,
                  }}
                />

                <div className="p-4 sm:p-6 lg:p-[36px_36px_32px]">
                  {/* Module Header */}
                  <div className="mb-4 flex flex-col gap-2 sm:mb-6 sm:gap-2.5">
                    <div className="flex items-center gap-3 sm:gap-4">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border sm:h-12 sm:w-12 ${isChapter1 ? "border-[var(--rv-ch1)]" : isChapter2 ? "border-[var(--rv-ch2)]" : "border-white/10 bg-white/[0.055]"}`}
                        style={
                          isChapter1
                            ? { backgroundColor: "var(--rv-ch1)" }
                            : isChapter2
                              ? { backgroundColor: "var(--rv-ch2)" }
                              : undefined
                        }
                      >
                        <IconComponent
                          size={20}
                          className={isChapter1 || isChapter2 ? "text-white" : "text-white/75"}
                          strokeWidth={1.6}
                        />
                      </div>
                      <div
                        className={`text-[10px] font-bold tracking-widest uppercase sm:text-[11px] ${isChapter1 ? "text-[var(--rv-ch1)]" : isChapter2 ? "text-[var(--rv-ch2-text)]" : "text-white/35"}`}
                      >
                        {tool.launch_module.eyebrow || tool.launch_module.label}
                      </div>
                    </div>
                    <h2
                      className={`w-full text-[clamp(18px,4vw,24px)] leading-[1.25] ${isChapter1 ? "text-white" : isChapter2 ? "text-[var(--rv-ch2-text)]" : "text-white/90"}`}
                    >
                      {tool.launch_module.heading || tool.launch_module.title}
                    </h2>
                  </div>

                  <div
                    className={`mb-4 h-px sm:mb-[22px] ${isChapter1 ? "bg-[var(--rv-ch1)]/30" : isChapter2 ? "bg-[var(--rv-ch2)]/30" : "bg-white/9"}`}
                  />

                  {/* Fee Block (Step 9 — Pay Filing Fee) */}
                  {tool.fee_block && (
                    <div className="mb-3 flex flex-col gap-3 rounded-[10px] border border-white/[0.09] bg-white/[0.05] p-3 sm:mb-[16px] sm:flex-row sm:items-center sm:gap-[16px] sm:p-[16px_18px]">
                      <div className="flex shrink-0 flex-col gap-[2px]">
                        <div className="text-[10px] font-bold tracking-widest text-white/35 uppercase">
                          {tool.fee_block.label}
                        </div>
                        <div className="font text-[28px] leading-none tracking-[-0.02em] text-white/90 sm:text-[32px]">
                          {tool.fee_block.amount}
                        </div>
                        <div className="mt-[2px] text-[11px] text-white/35">
                          {tool.fee_block.note}
                        </div>
                      </div>
                      <div className="h-px w-full shrink-0 bg-white/12 sm:h-[48px] sm:w-[1px]" />
                      <div className="flex min-w-0 flex-1 flex-col gap-[6px]">
                        {tool.fee_block.details.map((d: string, i: number) => (
                          <div
                            key={i}
                            className="flex items-start gap-[8px] text-[12px] leading-[1.45] font-medium text-white/85"
                          >
                            <div className="mt-[5px] h-[4px] w-[4px] shrink-0 rounded-full bg-[rgba(200,170,100,0.7)]" />
                            <span>{d}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Review Checklist (Step 10 — Review & Submit) */}
                  {tool.review_checklist && tool.review_checklist.length > 0 && (
                    <div className="mb-[20px] flex flex-col gap-2.5 sm:gap-2">
                      {tool.review_checklist.map((item: string, i: number) => (
                        <div
                          key={i}
                          className={`${
                            isChapter1
                              ? "border"
                              : isChapter2
                                ? "border border-[var(--rv-ch2)]/30 bg-[var(--rv-ch2-panel)]"
                                : "border border-white/12 bg-white/[0.08]"
                          } flex items-start gap-3 rounded-[12px] p-3 sm:p-[12px_16px]`}
                          style={
                            isChapter1
                              ? {
                                  backgroundColor: "var(--rv-ch1-feature-bg)",
                                  borderColor: "rgba(130,132,191,0.3)",
                                }
                              : isChapter2
                                ? {
                                    backgroundColor: "var(--rv-ch2-feature-bg)",
                                    borderColor: "rgba(82,10,80,0.28)",
                                  }
                                : {}
                          }
                        >
                          <div className="mt-[1px] flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/20">
                            <Check size={12} strokeWidth={2.5} className="text-emerald-400" />
                          </div>
                          <div
                            className={`text-[12px] leading-[1.45] font-medium sm:text-[13px] ${
                              isChapter1
                                ? "text-[var(--rv-ch1-text)]"
                                : isChapter2
                                  ? "text-[var(--rv-ch2-text)]"
                                  : "text-white/90"
                            }`}
                          >
                            {item}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Who this step is for (DS-260): same people and statuses as every other per-person step */}
                  {isPerApplicant && sId === "step_2_3" && visibleStepApplicants.length > 0 && (
                    <div className="mb-4 sm:mb-5">
                      <div className="mb-2 text-[10px] font-bold tracking-[0.12em] text-[var(--rv-ch2-text)]/60 uppercase">
                        {t("journeyApplicants.whoThisStepIsFor")}
                      </div>
                      <div className="flex flex-wrap items-start gap-3 sm:gap-4">
                        {visibleStepApplicants.map((app, index) => {
                          const appState = getApplicantStepState(
                            state.applicantProgressByStep[sId],
                            app.id
                          );
                          const isSelected = selectedApplicant?.id === app.id;
                          const isLater =
                            app.status === "joining_later" || appState.status === "joining_later";
                          const isDone = !isLater && appState.status === "done";
                          const palette = getApplicantAvatarPalette(index);
                          const initials = getApplicantInitials(app.fullName, app.relation);
                          const relationLabel = t(`journeyApplicants.relation.${app.relation}`);

                          return (
                            <button
                              key={app.id}
                              type="button"
                              onClick={() => onSelectApplicant?.(app.id)}
                              aria-pressed={isSelected}
                              className="group flex flex-col items-center gap-1 text-center focus:outline-none"
                              title={`${app.fullName || relationLabel} (${relationLabel})`}
                            >
                              <div
                                className={`flex h-11 w-11 items-center justify-center rounded-full border-2 text-[13px] font-bold transition-all ${
                                  isSelected
                                    ? `scale-105 border-white shadow-[0_0_0_3px_rgba(255,255,255,0.28)] ${palette.solid}`
                                    : isLater
                                      ? "border-dashed border-amber-300 bg-amber-50 text-amber-800 opacity-80 group-hover:opacity-100"
                                      : `${palette.light} opacity-90 group-hover:opacity-100`
                                }`}
                              >
                                {initials}
                              </div>
                              <span
                                className={`max-w-[76px] truncate text-[11px] leading-tight ${
                                  isSelected
                                    ? "font-bold text-white"
                                    : "font-medium text-[var(--rv-ch2-text)]/75"
                                }`}
                              >
                                {app.fullName || relationLabel}
                              </span>
                              <span
                                className={`rounded-full px-1.5 py-px text-[9.5px] leading-tight font-bold ${
                                  isDone
                                    ? "bg-emerald-100 text-emerald-800"
                                    : isLater
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-white/15 text-white/80"
                                }`}
                              >
                                {isDone
                                  ? t("journeyApplicants.statusDone")
                                  : isLater
                                    ? t("journeyApplicants.statusJoiningLater")
                                    : t("journeyApplicants.statusTodo")}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Feature Cues: compact bullet list for step_2_3 per-applicant, card grid otherwise */}
                  {isPerApplicant && sId === "step_2_3" ? (
                    <ul
                      className={`flex flex-col gap-1.5 pl-1 ${tool.launch_module.button_label ? "mb-4 sm:mb-[22px]" : "mb-0"}`}
                    >
                      {tool.launch_module.features?.map((feat: string, i: number) => (
                        <li
                          key={i}
                          className="flex items-start gap-2.5 text-[12.5px] leading-[1.45] text-[var(--rv-ch2-text)]/85 sm:text-[13px]"
                        >
                          <span className="mt-[7px] h-[5px] w-[5px] shrink-0 rounded-full bg-[var(--rv-ch2)]" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div
                      className={`grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-[10px] ${tool.launch_module.button_label ? "mb-4 sm:mb-[26px]" : "mb-0"}`}
                    >
                      {tool.launch_module.features?.map((feat: string, i: number) => (
                        <div
                          key={i}
                          className={`${isChapter1 ? "border" : isChapter2 ? "border border-[var(--rv-ch2)]/30 bg-[var(--rv-ch2-panel)]" : "border border-white/10 bg-white/6"} flex items-start gap-2 rounded-[10px] p-3 sm:gap-[10px] sm:p-[12px_14px]`}
                          style={
                            isChapter1
                              ? {
                                  backgroundColor: "var(--rv-ch1-feature-bg)",
                                  borderColor: "rgba(130,132,191,0.3)",
                                }
                              : isChapter2
                                ? {
                                    backgroundColor: "var(--rv-ch2-feature-bg)",
                                    borderColor: "rgba(82,10,80,0.28)",
                                  }
                                : {}
                          }
                        >
                          <div
                            className={`mt-[6px] h-[5px] w-[5px] shrink-0 rounded-full ${
                              isChapter1
                                ? "bg-[var(--rv-ch1)]"
                                : isChapter2
                                  ? "bg-[var(--rv-ch2)]"
                                  : tool.launch_module.stripe_variant === "gold"
                                    ? "bg-[rgba(212,168,47,0.7)]"
                                    : tool.launch_module.stripe_variant === "green"
                                      ? "bg-[rgba(100,220,160,0.6)]"
                                      : isBeneficiaryTheme
                                        ? "bg-[#20a8a8bf]"
                                        : "bg-[var(--rv-launch-blue)]/70"
                            }`}
                          />
                          <div
                            className={`text-[12px] leading-[1.4] sm:text-[13px] ${isChapter1 ? "text-[var(--rv-ch1-text)]" : isChapter2 ? "text-[var(--rv-ch2-text)]" : "text-white/85"}`}
                          >
                            {feat}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Upload Requirements Info Block (Step 8 only) */}
                  {tool.upload_requirements && tool.upload_requirements.length > 0 && (
                    <div className="mt-3 mb-4 rounded-[10px] border border-white/9 bg-white/5 p-3 sm:mt-5 sm:mb-[26px] sm:p-[14px_16px]">
                      <div className="mb-2 text-[10px] font-bold tracking-widest text-white/35 uppercase sm:mb-[10px] sm:text-[11px]">
                        USCIS upload requirements
                      </div>
                      <div className="flex flex-col gap-2 sm:gap-[7px]">
                        {tool.upload_requirements?.map((req: string, i: number) => (
                          <div
                            key={i}
                            className="flex items-start gap-2.5 text-[12px] leading-[1.45] font-medium text-white/85 sm:gap-[10px] sm:text-[13px]"
                          >
                            <div className="mt-[5px] h-[4px] w-[4px] shrink-0 rounded-full bg-[var(--rv-launch-blue)]/60" />
                            <span>{req}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* CTA Area — only rendered when a button_label is defined */}
                  {(tool.launch_module.button_label || tool.launch_module.buttonText) && (
                    <div className="flex flex-col gap-[11px]">
                      <button
                        onClick={() => {
                          if (!stepEntitlement.guard()) return;
                          if (tool.launch_module.href) {
                            let targetHref = tool.launch_module.href;
                            if (isPerApplicant && sId === "step_2_3" && selectedApplicant) {
                              const jKey =
                                candidateCtx?.activeJourneyKey ||
                                (data.journey_type || "f4")
                                  .toLowerCase()
                                  .replace(/[^a-z0-9]/g, "") ||
                                "f4";
                              const sep = targetHref.includes("?") ? "&" : "?";
                              targetHref = `${targetHref}${sep}journeyKey=${encodeURIComponent(
                                jKey
                              )}&applicantId=${encodeURIComponent(selectedApplicant.id)}`;
                            }
                            openToolHref(targetHref);
                            markLaunched();
                          }
                        }}
                        className={`group inline-flex w-full cursor-pointer items-center justify-center gap-[10px] rounded-[12px] p-[14px_16px] font-sans text-[14px] font-semibold tracking-[0.01em] transition-all duration-200 sm:p-[16px_28px] sm:text-[15px] ${
                          isLaunched && tool.launch_module.return_note
                            ? isChapter1
                              ? "bg-[var(--rv-ch1)] text-white/90 shadow-[0_2px_10px_rgba(130,132,191,0.15)] hover:bg-[var(--rv-ch1-dark)]"
                              : isChapter2
                                ? "bg-[var(--rv-ch2)] text-white/90 shadow-[0_2px_10px_rgba(82,10,80,0.15)] hover:bg-[var(--rv-ch2-dark)]"
                                : "bg-[#2f6fd4] text-white/90 shadow-[0_2px_10px_rgba(47,111,212,0.2)] hover:bg-[#255ab3]"
                            : isChapter1
                              ? "bg-[var(--rv-ch1)] text-white shadow-[0_4px_20px_rgba(130,132,191,0.25)] hover:bg-[var(--rv-ch1-dark)]"
                              : isChapter2
                                ? "bg-[var(--rv-ch2)] text-white shadow-[0_4px_20px_rgba(82,10,80,0.25)] hover:translate-y-[-2px] hover:bg-[var(--rv-ch2-dark)] hover:text-white hover:shadow-[0_8px_32px_rgba(82,10,80,0.35)]"
                                : "bg-[#2f6fd4] text-white shadow-[0_4px_20px_rgba(47,111,212,0.35)] hover:translate-y-[-2px] hover:shadow-[0_8px_32px_rgba(47,111,212,0.45)]"
                        }`}
                        style={
                          isChapter1
                            ? {}
                            : !isLaunched || !tool.launch_module.return_note
                              ? {
                                  backgroundColor: isChapter2 ? "var(--rv-ch2)" : accentColor,
                                }
                              : {}
                        }
                      >
                        {isLaunched && tool.launch_module.return_note ? (
                          <>
                            <span>
                              {tool.launch_module.button_launched_label ||
                                tool.launch_module.button_label ||
                                tool.launch_module.buttonText}
                            </span>
                            <ArrowUpRight
                              size={18}
                              className="opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                            />
                          </>
                        ) : (
                          <>
                            <span>
                              {isPerApplicant && sId === "step_2_3" && selectedApplicant
                                ? `${tool.launch_module.button_label || tool.launch_module.buttonText} for ${selectedApplicant.fullName || selectedApplicant.relation}`
                                : tool.launch_module.button_label || tool.launch_module.buttonText}
                            </span>
                            <ArrowRight
                              size={18}
                              className="opacity-60 transition-transform group-hover:translate-x-0.5"
                            />
                          </>
                        )}
                      </button>

                      {isLaunched && tool.launch_module.return_note && (
                        <div className="animate-in fade-in slide-in-from-top-1 flex items-center justify-center gap-[6px] rounded-[10px] border border-white/10 bg-white/5 px-[12px] py-[10px] duration-300">
                          <Info size={14} className="text-white/40" strokeWidth={2} />
                          <p className="text-center text-[12px] font-medium text-white/50">
                            {typeof tool.launch_module.return_note === "object"
                              ? tool.launch_module.return_note.body ||
                                tool.launch_module.return_note.title
                              : tool.launch_module.return_note}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

          {/* COMPANION TOOL (e.g. CSPA checker on IR-2 step_1_4), opened via the toolbox */}
          {tool.companion_tool && onLaunchTool && (
            <CompanionToolCard
              config={tool.companion_tool}
              onLaunch={(key) => onLaunchTool(key)}
              className="mt-[12px]"
            />
          )}

          {/* SUPPORT CARDS */}
          {tool.support_cards && tool.support_cards.length > 0 && sId !== "step_2_1" && (
            <div
              className={`mt-[12px] flex flex-col gap-[12px] ${sId === "step_2_3" ? "mb-3" : "mb-0"}`}
            >
              {tool.support_cards.map((card: any, i: number) => (
                <div
                  key={i}
                  className="rounded-[10px] border-[1.5px] border-border bg-card p-[16px_18px]"
                >
                  <div className="mb-[10px] text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                    {card.label}
                  </div>
                  <div className="flex flex-col gap-[7px]">
                    {card.items?.map((item: string, j: number) => (
                      <div key={j} className="flex items-start gap-[8px]">
                        <div className="mt-[5px] h-[4px] w-[4px] shrink-0 rounded-full bg-primary/50" />
                        <span className="text-[13px] leading-[1.4] text-foreground/80">{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* CONSISTENCY BASELINE CAPTURE — step_1_4 (Fill I-130) */}
          {sId === "step_1_4" &&
            (() => {
              // Merge any saved baseline with profile-derived defaults (petitioner =
              // account holder, beneficiary = spouse) so OCR'd dates pre-fill the form.
              //
              // DOBs: the passport is the source of truth. When a passport-derived DOB
              // exists in the profile it WINS over any previously-saved baseline value,
              // so the I-130 dates always stay in sync with the uploaded passport (no
              // mismatch between Step 2's passport and this step). Marriage date keeps
              // saved-first priority since no passport supplies it.
              const savedBaseline = state.metadata?.consistencyBaseline as
                ConsistencyBaseline | undefined;
              const prof = profile as Record<string, any> | null;
              const derivedBaseline: ConsistencyBaseline = {
                ...savedBaseline,
                marriageDate:
                  savedBaseline?.marriageDate || prof?.relationship?.marriageDate || undefined,
                petitionerDateOfBirth:
                  prof?.dateOfBirth || savedBaseline?.petitionerDateOfBirth || undefined,
                beneficiaryDateOfBirth:
                  prof?.beneficiary?.dateOfBirth ||
                  savedBaseline?.beneficiaryDateOfBirth ||
                  undefined,
              };
              return (
                <ConsistencyBaselineCapture
                  baseline={derivedBaseline}
                  journeyType={data.journey_type}
                  onSave={(next) => actions.updateMetadata({ consistencyBaseline: next })}
                />
              );
            })()}

          {/* DS-260 CROSS-FORM CONSISTENCY CAPTURE — step_2_3 (Fill DS-260) */}
          {sId === "step_2_3" &&
            (() => {
              const prof = profile as Record<string, any> | null;
              const isF4PerApplicant =
                normJourneyType === "F4" && isPerApplicant && !!selectedApplicant;
              const isDerivativeApplicant =
                isF4PerApplicant && selectedApplicant?.relation !== "Principal";

              const savedI130 = state.metadata?.consistencyBaseline as
                ConsistencyBaseline | undefined;
              const i130Derived: ConsistencyBaseline = {
                ...savedI130,
                marriageDate:
                  savedI130?.marriageDate || prof?.relationship?.marriageDate || undefined,
                petitionerDateOfBirth:
                  prof?.dateOfBirth || savedI130?.petitionerDateOfBirth || undefined,
                beneficiaryDateOfBirth:
                  (isDerivativeApplicant
                    ? selectedApplicant?.dateOfBirth
                    : prof?.beneficiary?.dateOfBirth || selectedApplicant?.dateOfBirth) ||
                  savedI130?.beneficiaryDateOfBirth ||
                  undefined,
              };
              const savedDs260 = state.metadata?.ds260Baseline as Ds260Baseline | undefined;
              const ds260Derived: Ds260Baseline = {
                ...savedDs260,
                marriageDate:
                  savedDs260?.marriageDate || prof?.relationship?.marriageDate || undefined,
                petitionerDateOfBirth:
                  prof?.dateOfBirth || savedDs260?.petitionerDateOfBirth || undefined,
                beneficiaryDateOfBirth:
                  (isDerivativeApplicant
                    ? selectedApplicant?.dateOfBirth || savedDs260?.beneficiaryDateOfBirth
                    : prof?.beneficiary?.dateOfBirth || selectedApplicant?.dateOfBirth) ||
                  savedDs260?.beneficiaryDateOfBirth ||
                  undefined,
              };
              return (
                <>
                  {isF4PerApplicant && selectedApplicant && (
                    <Ds260ApplicantTracker
                      currentStep={currentStep as any}
                      state={state}
                      actions={actions}
                      applicant={selectedApplicant}
                      visibleApplicants={visibleStepApplicants}
                      onSelectApplicant={onSelectApplicant}
                      guard={stepEntitlement.guard}
                    />
                  )}
                  <Ds260BaselineCapture
                    key={selectedApplicant?.id || "default"}
                    i130Baseline={i130Derived}
                    baseline={ds260Derived}
                    journeyType={data.journey_type}
                    applicantLabel={
                      isF4PerApplicant && selectedApplicant
                        ? selectedApplicant.fullName || selectedApplicant.relation
                        : undefined
                    }
                    isDerivative={isDerivativeApplicant}
                    onSave={(next) => actions.updateMetadata({ ds260Baseline: next })}
                  />
                </>
              );
            })()}

          {/* BENEFICIARY RESIDENCE CAPTURE — step_1_5 (Fill I-130A) */}
          {sId === "step_1_5" &&
            (() => {
              // Seed the current country from the profile (beneficiary's residence,
              // falling back to nationality from passport OCR) when nothing has been
              // saved yet — so the user doesn't re-type what we already captured.
              const savedBaseline = state.metadata?.beneficiaryBaseline as
                BeneficiaryBaseline | undefined;
              const prof = profile as Record<string, any> | null;
              const derivedBaseline: BeneficiaryBaseline = {
                ...savedBaseline,
                currentCountry:
                  savedBaseline?.currentCountry ||
                  prof?.beneficiary?.countryOfResidence ||
                  prof?.beneficiary?.nationality ||
                  undefined,
              };
              return (
                <BeneficiaryResidenceCapture
                  baseline={derivedBaseline}
                  config={(currentStep as any).beneficiary_residence_capture}
                  petitionerCountry={state.metadata?.petitionerCountry as string | undefined}
                  onSave={(next) => actions.updateMetadata({ beneficiaryBaseline: next })}
                />
              );
            })()}

          {/* FILE QUALITY PRE-CHECK — step_1_7 for no-I-130A layouts (IR-5, IR-2), step_1_8 for IR-1 */}
          {((usesNoI130aLayout && sId === "step_1_7") ||
            (!usesNoI130aLayout && sId === "step_1_8")) && (
            <FileQualityPreCheck uploadedDocuments={uploadedDocuments} />
          )}

          {/* PRE-SUBMISSION SNAPSHOT — step_1_9 for no-I-130A layouts (IR-5, IR-2), step_1_10 for IR-1 */}
          {((usesNoI130aLayout && sId === "step_1_9") ||
            (!usesNoI130aLayout && sId === "step_1_10")) && (
            <PreSubmissionSnapshot
              journeyType={data.journey_type}
              consistencyBaseline={
                state.metadata?.consistencyBaseline as ConsistencyBaseline | undefined
              }
              beneficiaryBaseline={
                state.metadata?.beneficiaryBaseline as BeneficiaryBaseline | undefined
              }
              filingMethod={state.metadata?.filingMethod as string | undefined}
              eligibilityAnswers={
                (state.answers?.["eligibility-suite"] as
                  Record<string, Record<string, string | string[]> | undefined> | undefined) ??
                (state.metadata?.["questAnswers_eligibility-suite"] as
                  Record<string, Record<string, string | string[]> | undefined> | undefined)
              }
            />
          )}

          {/* SECONDARY ACTIONS ROW (Step 6 SPECIFIC) */}
          {(isUscisAccountStep || sId === "step_2_1") && (
            <div className="mb-[28px] flex flex-col">
              <div className="mb-[12px] grid grid-cols-1 gap-[12px] sm:grid-cols-2">
                {/* Tutorial / Guide Card */}
                <button
                  onClick={() => {
                    if (!stepEntitlement.guard()) return;
                    setTutorialIdx(0);
                    setIsTutorialOpen(true);
                  }}
                  className="group hover:border-primary flex cursor-pointer flex-col rounded-[16px] border-[1.5px] border-border bg-card p-[20px] text-left transition-all select-none hover:-translate-y-px hover:shadow-[0_4px_20px_rgba(47,111,212,0.1)]"
                >
                  <div className="mb-[12px] flex items-center gap-[10px]">
                    <div className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[9px] border border-purple-300/60 bg-purple-50 dark:border-purple-700/50 dark:bg-purple-950/40">
                      <Book size={18} className="text-purple-700 dark:text-purple-300" strokeWidth={1.7} />
                    </div>
                  </div>
                  <h3 className="mb-1 text-[14px] font-semibold text-foreground">
                    {isUscisAccountStep
                      ? "Step-by-Step Account Setup Guide"
                      : "Step-by-Step CEAC Access Guide"}
                  </h3>
                  <p className="text-[12px] leading-normal text-muted-foreground">
                    {isUscisAccountStep
                      ? "Walk through the USCIS account creation process screen by screen."
                      : "Show where to find your case number and invoice ID, and how first-time CEAC login works."}
                  </p>
                  <div className="text-primary mt-3 flex items-center gap-1 text-[12px] font-semibold">
                    <span>View guide</span>
                    <ArrowRight size={11} strokeWidth={2} />
                  </div>
                </button>

                {/* Credentials Card (Toggle Unsaved/Saved) */}
                {(isUscisAccountStep ? uscisCredentials : ceacCredentials) ? (
                  /* Saved Card */
                  <button
                    onClick={() => {
                      if (!stepEntitlement.guard()) return;
                      const portal = isUscisAccountStep ? "USCIS" : "NVC";
                      setWalletPortalType(portal);
                      if (portal === "USCIS") {
                        setIsWalletViewOpen(true);
                      } else {
                        setIsCeacModalOpen(true);
                      }
                    }}
                    className="group flex cursor-pointer flex-col rounded-[16px] border-[1.5px] border-emerald-300/70 bg-emerald-50 p-[20px] text-left transition-all select-none hover:-translate-y-px hover:border-emerald-600 hover:shadow-[0_4px_20px_rgba(21,116,79,0.1)] dark:border-emerald-800/50 dark:bg-emerald-950/30"
                  >
                    <div className="mb-[12px] flex items-center gap-[10px]">
                      <div className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[9px] border border-emerald-300/70 bg-emerald-100/70 dark:border-emerald-800/50 dark:bg-emerald-900/40">
                        <Lock size={18} className="text-emerald-700 dark:text-emerald-300" strokeWidth={1.7} />
                      </div>
                    </div>
                    <h3 className="mb-1 text-[14px] font-semibold text-foreground">
                      ✓ Credentials Saved
                    </h3>
                    <p className="text-[12px] leading-normal text-muted-foreground">
                      {sId === "step_1_6" ? "USCIS" : "CEAC"} credentials are stored in your Portal
                      Wallet.
                    </p>
                    <div className="mt-3 flex items-center gap-1 text-[12px] font-semibold text-emerald-700 dark:text-emerald-300">
                      <span>View saved credentials</span>
                      <ArrowRight size={11} strokeWidth={2} />
                    </div>
                  </button>
                ) : (
                  /* Unsaved Card */
                  <button
                    onClick={() => {
                      if (!stepEntitlement.guard()) return;
                      const portal = isUscisAccountStep ? "USCIS" : "NVC";
                      setWalletPortalType(portal);
                      if (portal === "USCIS") {
                        setIsWalletFormOpen(true);
                      } else {
                        setIsCeacModalOpen(true);
                      }
                    }}
                    className="group hover:border-primary flex cursor-pointer flex-col rounded-[16px] border-[1.5px] border-border bg-card p-[20px] text-left transition-all select-none hover:-translate-y-px hover:shadow-[0_4px_20px_rgba(47,111,212,0.1)]"
                  >
                    <div className="mb-[12px] flex items-center gap-[10px]">
                      <div className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[9px] border border-emerald-300/70 bg-emerald-50 dark:border-emerald-800/50 dark:bg-emerald-950/40">
                        <Wallet size={18} className="text-emerald-700 dark:text-emerald-300" strokeWidth={1.7} />
                      </div>
                    </div>
                    <h3 className="mb-1 text-[14px] font-semibold text-foreground">
                      Save {isUscisAccountStep ? "USCIS" : "CEAC"} Credentials
                    </h3>
                    <p className="text-[12px] leading-normal text-muted-foreground">
                      Securely store your {isUscisAccountStep ? "USCIS" : "CEAC"} login details in
                      Rahvana&apos;s Portal Wallet.
                    </p>
                    <div className="text-primary mt-3 flex items-center gap-1 text-[12px] font-semibold">
                      <span>Open credential vault</span>
                      <ArrowRight size={11} strokeWidth={2} />
                    </div>
                    {isUscisAccountStep && previousUscis && (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsImportUscisModalOpen(true);
                        }}
                        className="mt-3.5 flex items-center justify-between border-t border-border pt-3 text-[11px] font-semibold text-teal-700 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300"
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <span className="truncate">
                            Saved account: <strong>{previousUscis.username}</strong>
                          </span>
                        </span>
                        <span className="ml-2 shrink-0 underline">Load</span>
                      </div>
                    )}
                  </button>
                )}
              </div>

              {/* Detailed View (Below Row, Only when saved) */}
              {(isUscisAccountStep ? uscisCredentials : ceacCredentials) && (
                <div className="animate-in fade-in slide-in-from-top-2 flex flex-col rounded-[16px] border-[1.5px] border-emerald-300/70 bg-emerald-50 p-5 duration-300 dark:border-emerald-800/50 dark:bg-emerald-950/30">
                  <div className="mb-[10px] text-[10px] font-bold tracking-widest text-emerald-700 uppercase dark:text-emerald-300">
                    {isUscisAccountStep ? "USCIS" : "CEAC"} Credentials, Saved
                  </div>
                  <div className="flex flex-1 flex-col">
                    {isUscisAccountStep ? (
                      <>
                        <div className="flex items-center justify-between border-b border-emerald-300/60 py-1.5 dark:border-emerald-800/50">
                          <span className="text-[12px] font-medium text-muted-foreground">
                            Username / Email
                          </span>
                          <span className="font-mono text-[12px] font-semibold text-foreground">
                            {uscisCredentials?.username}
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-b border-emerald-300/60 py-1.5 dark:border-emerald-800/50">
                          <span className="text-[12px] font-medium text-muted-foreground">Password</span>
                          <span className="font-mono text-[12px] font-semibold tracking-widest text-foreground">
                            ••••••••
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-b border-emerald-300/60 py-1.5 dark:border-emerald-800/50">
                          <span className="text-[12px] font-medium text-muted-foreground">
                            Security Questions
                          </span>
                          <span className="text-[12px] font-semibold text-foreground">
                            {uscisCredentials?.security_questions.length} saved
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center justify-between border-b border-emerald-300/50 py-1.5 dark:border-emerald-800/50">
                          <span className="text-[12px] font-medium text-muted-foreground">
                            NVC Case Number
                          </span>
                          <span className="font-mono text-[12px] font-semibold text-foreground">
                            {ceacCredentials?.nvc_case_number ? "••••••••" : ""}
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-b border-emerald-300/50 py-1.5 dark:border-emerald-800/50">
                          <span className="text-[12px] font-medium text-muted-foreground">
                            Invoice ID Number
                          </span>
                          <span className="font-mono text-[12px] font-semibold text-foreground">
                            {ceacCredentials?.nvc_invoice_id ? "••••••••" : ""}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                  <Link
                    href="/portal-wallet"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-[12px] inline-flex w-fit cursor-pointer items-center gap-[5px] text-[12px] font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
                  >
                    <span>Go to Portal Wallet</span>
                    <ExternalLink size={11} strokeWidth={2} />
                  </Link>
                </div>
              )}

              {/* Case Registration Form (Step 2.1 - NVC Welcome) */}
              {sId === "step_2_1" && state.answers?.["c2s1"] && (
                <div className="animate-in fade-in slide-in-from-top-2 mt-4 duration-300">
                  <CaseRegistrationForm
                    existingData={{
                      nvcCaseNum: state.metadata?.nvcCaseNum,
                      nvcInvoice: state.metadata?.nvcInvoice,
                      embassyCity: state.metadata?.embassyCity,
                      beneficiaryName: state.metadata?.beneficiaryName,
                      passportNumber: state.metadata?.passportNumber,
                      surname: state.metadata?.surname,
                    }}
                    onComplete={(data) => {
                      actions.updateMetadata({
                        nvcCaseNum: data.nvcCaseNum,
                        nvcInvoice: data.nvcInvoice,
                        embassyCity: data.embassyCity,
                        beneficiaryName: data.beneficiaryName,
                        passportNumber: data.passportNumber,
                        surname: data.surname,
                      });
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Guide / Wallet Cards Row */}
          {(tool.guide_card || tool.wallet_card) && (
            <div
              className={`grid grid-cols-1 ${
                tool.guide_card && tool.wallet_card ? "md:grid-cols-2" : ""
              } mb-3 gap-[12px]`}
            >
              {tool.guide_card &&
                (() => {
                  const cards = Array.isArray(tool.guide_card)
                    ? tool.guide_card
                    : [tool.guide_card];

                  return cards.map((card: any, idx: number) => {
                    const guideFeatureKey = "step_guides";
                    const isGuideLocked = !plan.canUse(guideFeatureKey);
                    const hasWalletCard = !!tool.wallet_card;

                    if (hasWalletCard) {
                      return (
                        <button
                          key={idx}
                          onClick={() => {
                            if (isGuideLocked) {
                              setUpgradeModalFeature(guideFeatureKey);
                            } else {
                              if (card.id === "add-household-member") {
                                setTutorialPath("household_member");
                              } else if (card.id === "add-joint-sponsor") {
                                setTutorialPath("joint_sponsor");
                              }
                              setTutorialIdx(0);
                              setIsTutorialOpen(true);
                            }
                          }}
                          className={`group relative flex w-full cursor-pointer flex-col rounded-[16px] border-[1.5px] bg-card p-[20px] text-left transition-all select-none hover:-translate-y-px ${
                            isGuideLocked
                              ? "border-border hover:border-amber-400/60 hover:shadow-[0_8px_30px_rgba(160,96,0,0.06)]"
                              : "hover:border-primary border-border hover:shadow-[0_4px_20px_rgba(47,111,212,0.1)]"
                          }`}
                        >
                          <div className="mb-[12px] flex items-center gap-[10px]">
                            <div
                              className={`flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[9px] border border-purple-300/60 bg-purple-50 transition-opacity dark:border-purple-700/50 dark:bg-purple-950/40 ${
                                isGuideLocked ? "opacity-50" : ""
                              }`}
                            >
                              <Monitor size={18} className="text-purple-700 dark:text-purple-300" strokeWidth={1.7} />
                            </div>
                          </div>
                          <div className="min-w-0 flex-1">
                            <h3
                              className={`mb-1 text-[14px] font-semibold ${
                                isGuideLocked ? "text-muted-foreground" : "text-foreground"
                              }`}
                            >
                              {card.title}
                            </h3>
                            <p
                              className={`text-[12px] leading-normal ${
                                isGuideLocked ? "text-muted-foreground/70" : "text-muted-foreground"
                              }`}
                            >
                              {card.subtitle}
                            </p>
                          </div>
                          <div
                            className={`mt-3 flex items-center gap-1 text-[12px] font-semibold ${
                              isGuideLocked ? "text-amber-600 dark:text-amber-400" : "text-primary"
                            }`}
                          >
                            {isGuideLocked ? (
                              <>
                                <span>Unlock guide</span>
                                <Lock size={11} strokeWidth={2.5} />
                              </>
                            ) : (
                              <>
                                <span>View guide</span>
                                <ArrowRight size={11} strokeWidth={2} />
                              </>
                            )}
                          </div>
                        </button>
                      );
                    }

                    return (
                      <button
                        key={idx}
                        onClick={() => {
                          if (isGuideLocked) {
                            setUpgradeModalFeature(guideFeatureKey);
                          } else {
                            if (card.id === "add-household-member") {
                              setTutorialPath("household_member");
                            } else if (card.id === "add-joint-sponsor") {
                              setTutorialPath("joint_sponsor");
                            }
                            setTutorialIdx(0);
                            setIsTutorialOpen(true);
                          }
                        }}
                        className={`group relative mt-[12px] mb-[20px] flex w-full cursor-pointer flex-col gap-[14px] rounded-[16px] border-[1.5px] border-border bg-card p-[16px_18px] text-left transition-all select-none sm:mt-[16px] sm:mb-[28px] sm:flex-row sm:items-center sm:gap-[16px] sm:p-[20px_24px] ${
                          isGuideLocked
                            ? "hover:border-amber-400/60 hover:shadow-[0_8px_30px_rgba(160,96,0,0.06)]"
                            : "hover:border-primary/40 hover:shadow-[0_8px_30px_rgba(12,27,51,0.06)]"
                        }`}
                      >
                        <div
                          className={`flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[12px] border border-purple-300/60 bg-purple-50 transition-opacity dark:border-purple-700/50 dark:bg-purple-950/40 ${
                            isGuideLocked ? "opacity-50" : ""
                          }`}
                        >
                          <Monitor size={20} className="text-purple-700 dark:text-purple-300" strokeWidth={1.7} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3
                            className={`mb-0.5 text-[14px] font-bold sm:text-[15px] ${
                              isGuideLocked ? "text-muted-foreground" : "text-foreground"
                            }`}
                          >
                            {card.title}
                          </h3>
                          <p
                            className={`text-[12px] leading-tight sm:text-[13px] ${
                              isGuideLocked ? "text-muted-foreground/70" : "text-muted-foreground"
                            }`}
                          >
                            {card.subtitle}
                          </p>
                        </div>
                        <div
                          className={`mt-0 flex items-center gap-1.5 self-start text-[12px] font-semibold sm:mt-0 sm:self-auto sm:text-[13px] ${
                            isGuideLocked ? "text-amber-600 dark:text-amber-400" : "text-primary"
                          }`}
                        >
                          {isGuideLocked ? (
                            <>
                              <span>Unlock</span>
                              <Lock size={14} strokeWidth={2.5} />
                            </>
                          ) : (
                            <>
                              <span>{card.cta_label || "View guide"}</span>
                              <ArrowRight size={14} strokeWidth={2.5} />
                            </>
                          )}
                        </div>
                      </button>
                    );
                  });
                })()}

              {tool.wallet_card &&
                (() => {
                  const walletFeatureKey = "tracker_reminders";
                  const isWalletLocked = !plan.canUse(walletFeatureKey);

                  return (
                    <button
                      onClick={() => {
                        if (isWalletLocked) {
                          setUpgradeModalFeature(walletFeatureKey);
                          return;
                        }
                        if (tool.wallet_card?.type === "nvc_fee") {
                          setIsNvcFeeModalOpen(true);
                        } else if (tool.wallet_card?.type === "ceac_creds") {
                          setIsCeacModalOpen(true);
                        }
                      }}
                      className={`group relative flex cursor-pointer flex-col rounded-[16px] border-[1.5px] p-[20px] text-left transition-all select-none hover:-translate-y-px ${
                        isWalletLocked
                          ? "border-border bg-card hover:border-amber-400/60 hover:shadow-[0_4px_20px_rgba(160,96,0,0.08)]"
                          : (tool.wallet_card?.type === "ceac_creds" && ceacCredentials) ||
                              (tool.wallet_card?.type === "nvc_fee" && state.metadata.nvcFeeStatus)
                            ? "border-emerald-300/70 bg-emerald-50 dark:border-emerald-800/50 dark:bg-emerald-950/30"
                            : "hover:border-primary border-border bg-card hover:shadow-[0_4px_20px_rgba(47,111,212,0.1)]"
                      } `}
                    >
                      <div className="mb-[12px] flex items-center gap-[10px]">
                        <div
                          className={`flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[9px] border ${
                            isWalletLocked
                              ? "border-teal-300/60 bg-teal-50 opacity-50 dark:border-teal-700/50 dark:bg-teal-950/40"
                              : (tool.wallet_card?.type === "ceac_creds" && ceacCredentials) ||
                                  (tool.wallet_card?.type === "nvc_fee" &&
                                    state.metadata.nvcFeeStatus)
                                ? "border-emerald-300/70 bg-emerald-100/70 dark:border-emerald-800/50 dark:bg-emerald-900/40"
                                : tool.wallet_card?.type === "ceac_creds"
                                  ? "border-emerald-300/70 bg-emerald-50 dark:border-emerald-800/50 dark:bg-emerald-950/40"
                                  : "border-teal-300/60 bg-teal-50 dark:border-teal-700/50 dark:bg-teal-950/40"
                          }`}
                        >
                          {tool.wallet_card?.type === "ceac_creds" ? (
                            <Lock size={18} className="text-emerald-700 dark:text-emerald-300" strokeWidth={1.7} />
                          ) : (
                            <CreditCard
                              size={18}
                              className="text-teal-700 dark:text-teal-300"
                              strokeWidth={1.7}
                            />
                          )}
                        </div>
                      </div>

                      <h3
                        className={`mb-1 text-[14px] font-semibold ${
                          isWalletLocked
                            ? "text-muted-foreground"
                            : (tool.wallet_card?.type === "ceac_creds" && ceacCredentials) ||
                                (tool.wallet_card?.type === "nvc_fee" &&
                                  state.metadata.nvcFeeStatus)
                              ? "text-emerald-700 dark:text-emerald-300"
                              : "text-foreground"
                        }`}
                      >
                        {!isWalletLocked &&
                        ((tool.wallet_card?.type === "ceac_creds" && ceacCredentials) ||
                          (tool.wallet_card?.type === "nvc_fee" && state.metadata.nvcFeeStatus))
                          ? `✓ ${tool.wallet_card?.title.replace("Save", "Details")}`
                          : tool.wallet_card?.title}
                      </h3>

                      <p
                        className={`text-[12px] leading-normal ${isWalletLocked ? "text-muted-foreground/70" : "text-muted-foreground"}`}
                      >
                        {tool.wallet_card?.subtitle}
                      </p>

                      <div
                        className={`mt-3 flex items-center gap-1 text-[12px] font-semibold ${
                          isWalletLocked
                            ? "text-amber-600 dark:text-amber-400"
                            : (tool.wallet_card?.type === "ceac_creds" && ceacCredentials) ||
                                (tool.wallet_card?.type === "nvc_fee" &&
                                  state.metadata.nvcFeeStatus)
                              ? "text-emerald-700 dark:text-emerald-300"
                              : "text-primary"
                        }`}
                      >
                        {isWalletLocked ? (
                          <>
                            <Lock size={11} strokeWidth={2.2} />
                            <span>Unlock feature</span>
                            <ArrowRight size={11} strokeWidth={2} />
                          </>
                        ) : (
                          <span>
                            {(tool.wallet_card?.type === "ceac_creds" && ceacCredentials) ||
                            (tool.wallet_card?.type === "nvc_fee" && state.metadata.nvcFeeStatus)
                              ? "View saved details"
                              : tool.wallet_card?.type === "ceac_creds"
                                ? "Open credential vault"
                                : "Update payment record"}
                            <ArrowRight size={11} strokeWidth={2} className="ml-1 inline" />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })()}
            </div>
          )}
          {/* ACTION CARDS ROW (Step 3 SPECIFIC) */}
          {tool.action_cards && (
            <div className="mb-4 grid grid-cols-1 gap-[12px] sm:grid-cols-2">
              {tool.action_cards.map((card: ActionCardV3) => (
                <button
                  key={card.id}
                  onClick={() => {
                    if (card.type === "tutorial") {
                      if (!stepEntitlement.guard()) return;
                      setTutorialIdx(0);
                      setIsTutorialOpen(true);
                    } else if (card.href) {
                      if (!stepEntitlement.guard()) return;
                      openToolHref(card.href);
                    }
                  }}
                  className="group hover:border-primary flex cursor-pointer flex-col rounded-[16px] border-[1.5px] border-border bg-card p-[20px] text-left transition-all select-none hover:-translate-y-px hover:shadow-[0_4px_20px_rgba(47,111,212,0.1)]"
                >
                  <div className="mb-[12px] flex items-center gap-[10px]">
                    <div
                      className={`flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[9px] border ${
                        card.id === "tutorial"
                          ? "border-purple-300/60 bg-purple-50 dark:border-purple-700/50 dark:bg-purple-950/40"
                          : "border-teal-300/60 bg-teal-50 dark:border-teal-700/50 dark:bg-teal-950/40"
                      }`}
                    >
                      {card.icon === "tutorial" ? (
                        <Monitor size={18} className="text-purple-700 dark:text-purple-300" strokeWidth={1.7} />
                      ) : (
                        <Globe size={18} className="text-teal-700 dark:text-teal-300" strokeWidth={1.7} />
                      )}
                    </div>
                  </div>
                  <h3 className="mb-1 text-[14px] font-semibold text-foreground">{card.title}</h3>
                  <p className="text-[12px] leading-normal text-muted-foreground">{card.subtitle}</p>
                  <div className="text-primary mt-3 flex items-center gap-1 text-[12px] font-semibold">
                    <span>{card.cta_label}</span>
                    <ArrowRight size={11} strokeWidth={2} />
                  </div>
                </button>
              ))}
            </div>
          )}
          {/* Disclaimer */}
          <p className="mt-2.5 pt-1 text-center text-[11.5px] leading-[1.65] text-muted-foreground sm:mt-5">
            {tool.disclaimer ||
              "Rahvana provides structured guidance only. This is not legal advice, always verify with official sources."}
          </p>

          {/* Citations section */}
          {renderCitationsSection()}
        </div>
      </div>
    );
  };

  if (!currentStep) return null;

  // (moved to top-level, see above)

  return (
    <div
      className={`relative flex h-full flex-1 flex-col overflow-hidden font-sans ${customRenderer ? "bg-background" : ""}`}
    >
      {customRenderer ? (
        <div
          ref={customScrollContainerRef}
          className="scrollbar-hide relative flex flex-1 flex-col items-center overflow-y-auto pb-[72px] sm:pb-[100px]"
        >
          {customRenderer}
          {renderCitationsSection()}
        </div>
      ) : (
        <div
          ref={scrollContainerRef}
          className={`scrollbar-hide relative flex flex-1 flex-col items-center overflow-y-auto pb-[72px] sm:pb-[100px] ${
            currentStep.step_type === "quest"
              ? ""
              : `px-2 pb-6 sm:px-4 md:px-8 md:pb-10 lg:px-12 lg:pb-12 ${JOURNEY_VIEW_TOP}`
          }`}
        >
          {/* Quiz Overlay Refinement - Now absolute below headers */}
          {showQuiz && (
            <div className="animate-in slide-in-from-bottom-[20px] fade-in fixed inset-0 z-[110] flex flex-col bg-background font-sans duration-[0.28s] ease-[cubic-bezier(0.4,0,0.2,1)]">
              <header className="flex h-[64px] shrink-0 items-center gap-[32px] border-b border-border bg-card px-[24px]">
                <button
                  onClick={() => setShowQuiz(false)}
                  className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X size={20} strokeWidth={2.5} />
                </button>

                <div className="flex-1">
                  <div className="bg-primary/30 h-[4px] w-full overflow-hidden rounded-full">
                    <div
                      className="bg-primary h-full transition-all duration-500 ease-out"
                      style={{
                        width: quizResult
                          ? "100%"
                          : `${((quizScreenIdx + 1) / (currentStep.filing_data?.quiz?.screens.length || 1)) * 100}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="shrink-0 text-[12px] font-bold whitespace-nowrap text-muted-foreground">
                  {quizResult
                    ? "Done"
                    : `${quizScreenIdx + 1} / ${currentStep.filing_data?.quiz?.screens.length}`}
                </div>
              </header>

              <div className="flex flex-1 flex-col items-center overflow-y-auto bg-background p-[48px_24px_32px]">
                <div className="flex w-full max-w-[560px] flex-col items-center">
                  {!quizResult ? (
                    (() => {
                      const screen = currentStep.filing_data?.quiz?.screens[quizScreenIdx];
                      if (!screen) return null;
                      const selVal = quizAnswers[screen.id]?.value;
                      return (
                        <div className="animate-in fade-in slide-in-from-right-[10px] w-full duration-[0.22s] ease-out">
                          <div className="text-primary mb-[14px] text-[10px] font-black tracking-widest uppercase">
                            Step 3 · Decide Filing Method
                          </div>
                          <h2 className="mb-[10px] text-[clamp(20px,3.5vw,26px)] leading-[1.35] text-foreground">
                            {screen.question}
                          </h2>
                          <p className="mb-[28px] text-[14px] leading-[1.6] text-muted-foreground">
                            {screen.helper}
                          </p>

                          <div className="mb-[24px] flex flex-col gap-[10px]">
                            {screen.options.map((opt: any) => (
                              <button
                                key={opt.value}
                                onClick={() =>
                                  setQuizAnswers({
                                    ...quizAnswers,
                                    [screen.id]: {
                                      value: opt.value,
                                      signal: opt.signal,
                                    },
                                  })
                                }
                                className={`flex w-full items-start gap-[14px] rounded-[14px] border-[1.5px] p-[16px_20px] text-left transition-all duration-200 select-none ${selVal === opt.value ? "border-primary bg-primary/15 shadow-[0_0_0_3px_rgba(59,125,216,0.12)]" : "hover:border-primary border-border bg-card hover:bg-primary/10"}`}
                              >
                                <div
                                  className={`mt-px flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-[0.22s] ${selVal === opt.value ? "border-primary bg-primary" : "border-border"}`}
                                >
                                  {selVal === opt.value && (
                                    <div className="animate-in zoom-in h-[8px] w-[8px] rounded-full bg-zinc-50 duration-150" />
                                  )}
                                </div>
                                <span className="text-[15px] leading-[1.4] font-medium text-foreground">
                                  {opt.label}
                                </span>
                              </button>
                            ))}
                          </div>
                          <button
                            disabled={!selVal}
                            onClick={handleNextQuiz}
                            className={`w-full rounded-[14px] p-[16px] text-[15px] font-semibold transition-all duration-[0.2s] ${
                              selVal
                                ? "bg-primary hover:bg-primary/90 text-primary-foreground hover:-translate-y-px hover:shadow-[0_6px_20px_rgba(59,125,216,0.28)]"
                                : "bg-primary/30 cursor-not-allowed text-muted-foreground opacity-50"
                            }`}
                          >
                            Continue
                          </button>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="animate-in fade-in slide-in-from-left-[10px] w-full border border-transparent duration-[0.22s] ease-out">
                      <div
                        className={`mx-auto mb-[22px] flex h-[68px] w-[68px] flex-col items-center justify-center rounded-full border-[2px] ${
                          quizResult.type === "online"
                            ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                            : quizResult.type === "paper"
                              ? "border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-700/60 dark:bg-indigo-950/40 dark:text-indigo-300"
                              : quizResult.type === "lean-online"
                                ? "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300"
                                : "border-purple-300 bg-purple-50 text-purple-700 dark:border-purple-700/60 dark:bg-purple-950/40 dark:text-purple-300"
                        }`}
                      >
                        <span className="text-[26px] font-bold">
                          {quizResult.type === "online" ? (
                            "✓"
                          ) : quizResult.type === "paper" ? (
                            <Mail size={24} strokeWidth={2.5} />
                          ) : quizResult.type === "lean-online" ? (
                            "↗"
                          ) : (
                            "?"
                          )}
                        </span>
                      </div>

                      <div className="mb-[18px] text-center">
                        <div
                          className={`inline-flex items-center gap-[6px] rounded-full border p-[6px_16px] text-[12px] font-semibold tracking-[0.06em] uppercase ${
                            quizResult.type === "online"
                              ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                              : quizResult.type === "paper"
                                ? "border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-700/60 dark:bg-indigo-950/40 dark:text-indigo-300"
                                : quizResult.type === "lean-online"
                                  ? "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300"
                                  : "border-purple-300 bg-purple-50 text-purple-700 dark:border-purple-700/60 dark:bg-purple-950/40 dark:text-purple-300"
                          }`}
                        >
                          {quizResult.headline}
                        </div>
                      </div>

                      <h2 className="mb-[10px] w-full text-center text-[clamp(22px,3.5vw,28px)] leading-[1.3] text-foreground">
                        {quizResult.headline === "Check with your representative"
                          ? "Verify with your Attorney"
                          : quizResult.type === "online"
                            ? "Online filing looks like the right choice"
                            : "Paper filing looks like the better fit"}
                      </h2>

                      <p className="mx-auto mt-2 mb-[28px] max-w-[460px] text-center text-[14px] leading-[1.7] text-muted-foreground">
                        {quizResult.body}
                      </p>

                      <div className="mb-[28px] rounded-[14px] border border-border bg-muted/40 p-[18px_20px]">
                        <div className="mb-[12px] text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                          Factors considered
                        </div>
                        <div className="flex flex-col">
                          {quizResult.factors.map((f, i) => {
                            return (
                              <div
                                key={i}
                                className={`flex items-start gap-[10px] py-[8px] ${i !== quizResult.factors.length - 1 ? "border-b border-border" : ""}`}
                              >
                                <div className="mt-[6px] h-[5px] w-[5px] shrink-0 rounded-full bg-muted-foreground" />
                                <span className="text-[14px] leading-normal text-foreground/80">
                                  {f.text}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="mb-[32px] flex w-full flex-col gap-[12px]">
                        <div className="mb-1 text-center text-[12px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">
                          Select your filing method
                        </div>

                        <div className="grid grid-cols-1 gap-[12px] md:grid-cols-2">
                          <button
                            onClick={() => {
                              setShowQuiz(false);
                              handleConfirmation("online");
                            }}
                            className={`group relative flex w-full flex-col rounded-[14px] border-[2px] p-[18px_20px] text-left transition-all duration-[0.2s] select-none hover:-translate-y-px ${quizResult.emphasize === "online" || quizResult.type === "lean-online" ? "border-emerald-300 bg-emerald-50 hover:border-emerald-900 hover:bg-emerald-800 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:hover:bg-emerald-900" : "hover:border-primary border-border bg-card"}`}
                          >
                            <div
                              className={`mb-[6px] text-[10px] font-bold tracking-[0.09em] uppercase transition-colors ${quizResult.emphasize === "online" || quizResult.type === "lean-online" ? "text-emerald-700 group-hover:text-white/85 dark:text-emerald-300" : "text-primary"}`}
                            >
                              Online
                            </div>
                            <div
                              className={`mb-[4px] text-[16px] leading-tight font-semibold transition-colors ${quizResult.emphasize === "online" || quizResult.type === "lean-online" ? "text-foreground group-hover:text-white" : "text-foreground"}`}
                            >
                              File Online
                            </div>
                            <div
                              className={`text-[12px] transition-colors ${quizResult.emphasize === "online" || quizResult.type === "lean-online" ? "text-muted-foreground group-hover:text-white/85" : "text-muted-foreground"}`}
                            >
                              $625 · myUSCIS · instant
                            </div>
                            {(quizResult.emphasize === "online" ||
                              quizResult.type === "lean-online") && (
                              <div className="bg-primary absolute top-[14px] right-[14px] rounded-full px-[9px] py-[3px] text-[9px] font-bold tracking-[0.06em] text-primary-foreground uppercase">
                                Recommended
                              </div>
                            )}
                          </button>

                          <button
                            onClick={() => {
                              setShowQuiz(false);
                              handleConfirmation("paper");
                            }}
                            className={`group relative flex w-full flex-col rounded-[14px] border-[2px] p-[18px_20px] text-left transition-all duration-[0.2s] select-none hover:-translate-y-px ${quizResult.emphasize === "paper" ? "border-indigo-300 bg-indigo-50 hover:border-indigo-950 hover:bg-indigo-800 dark:border-indigo-700/60 dark:bg-indigo-950/40 dark:hover:bg-indigo-900" : "hover:border-primary border-border bg-card"}`}
                          >
                            <div
                              className={`mb-[6px] text-[10px] font-bold tracking-[0.09em] uppercase transition-colors ${quizResult.emphasize === "paper" ? "text-indigo-700 group-hover:text-white/85 dark:text-indigo-300" : "text-indigo-700 dark:text-indigo-300"}`}
                            >
                              Paper
                            </div>
                            <div
                              className={`mb-[4px] text-[16px] leading-tight font-semibold transition-colors ${quizResult.emphasize === "paper" ? "text-foreground group-hover:text-white" : "text-foreground"}`}
                            >
                              File by Mail
                            </div>
                            <div
                              className={`text-[12px] transition-colors ${quizResult.emphasize === "paper" ? "text-muted-foreground group-hover:text-white/85" : "text-muted-foreground"}`}
                            >
                              $675 · mail packet
                            </div>
                            {quizResult.emphasize === "paper" && (
                              <div className="bg-primary absolute top-[14px] right-[14px] rounded-full px-[9px] py-[3px] text-[9px] font-bold tracking-[0.06em] text-primary-foreground uppercase">
                                Recommended
                              </div>
                            )}
                          </button>
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          setQuizResult(null);
                          setQuizScreenIdx(0);
                        }}
                        className="w-full rounded-[14px] border-[1.5px] border-border bg-transparent py-[14px] text-[14px] font-medium text-muted-foreground transition-all hover:border-foreground/50 hover:text-foreground"
                      >
                        ← Review my answers
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className={`w-full ${currentStep.step_type === "quest" ? "" : "max-w-4xl"} mx-auto`}>
            {currentStep.step_type === "quest" ? (
              <div
                //              className={`w-full min-h-[600px] flex flex-col items-center${isChapter2 ? " ch2step-bg" : ""}${isChapter3 ? " ch3step-bg" : ""}`}
                className={`flex min-h-0 w-full flex-col items-center`}
              >
                <QuestRenderer
                  quest={currentStep.quest_data as unknown as QuestSuiteV3}
                  onComplete={handleToggleComplete}
                  state={state}
                  actions={actions}
                  isChapter1={isChapter1}
                  isChapter2={isChapter2}
                  isChapter3={isChapter3}
                  journeyType={data.journey_type}
                  onLaunchTool={onLaunchTool ? (key) => onLaunchTool(key) : undefined}
                />
              </div>
            ) : currentStep.step_type === "tool" ? (
              renderToolStep()
            ) : currentStep.step_type === "guide" ? (
              <GuideStepRenderer
                guideData={(currentStep as any).guide_data}
                stepName={currentStep.step_name}
                stepDescription={currentStep.step_description}
                actions={actions}
                state={state}
              />
            ) : currentStep.step_type === "action" ? (
              <div
              // style={
              //   isChapter3
              //     ? {
              //         backgroundImage:
              //           "linear-gradient(rgba(255,255,255,0.32), rgba(255,255,255,0.32)), url('/assets/images/ch3steps-bg.png')",
              //         backgroundSize: "cover",
              //         backgroundPosition: "center",
              //         backgroundRepeat: "no-repeat",
              //         backgroundAttachment: "fixed",
              //         minHeight: "100vh",
              //       }
              //     : isChapter2
              //       ? {
              //           backgroundImage:
              //             "linear-gradient(rgba(255,255,255,0.54), rgba(255,255,255,0.54)), url('/assets/images/ch2steps-bg.png')",
              //           backgroundSize: "cover",
              //           backgroundPosition: "center",
              //           backgroundRepeat: "no-repeat",
              //           backgroundAttachment: "fixed",
              //           minHeight: "100vh",
              //         }
              //       : {}
              // }
              >
                <ActionStepRenderer
                  step={currentStep}
                  isCompleted={state.completedSteps.has(currentStep.step_key)}
                  onToggleComplete={handleToggleComplete}
                  chapter={currentChapter?.chapter_name || "Chapter"}
                  filingType={
                    state.metadata.filingMethod === "online" ? "Online Filing" : "Paper Filing"
                  }
                  state={state}
                  actions={actions}
                  isChapter1={isChapter1}
                  isChapter2={isChapter2}
                  isChapter3={isChapter3}
                  guard={stepEntitlement.guard}
                />

                {/* PACKET SECTION CHECKLIST — Assemble Packet, mailing path */}
                {(currentStep as any).action_data?.packet_section_checklist && (
                  <PacketSectionChecklist
                    config={(currentStep as any).action_data?.packet_section_checklist}
                    checked={state.metadata?.packetChecklist as Record<string, boolean> | undefined}
                    onToggle={(next) => actions.updateMetadata({ packetChecklist: next })}
                  />
                )}
              </div>
            ) : currentStep.step_type === "docs" ? (
              <>
                {/* Document Questionnaire Overlay — shown once for step_1_2 */}
                {showDocQuestionnaire && currentStep.step_key === "step_1_2" && (
                  <DocumentQuestionnaire
                    config={questionnaireConfig}
                    initialAnswers={derivedDocAnswers}
                    onComplete={(result: QuestionnaireResult) => {
                      const flags = syncQuestionnaireAnswersToFlags(result.answers);
                      // Persist answers + completion flag + scenarioFlags via backend
                      actions.updateMetadata({
                        docQuestionnaireCompleted: true,
                        docQuestionnaireAnswers: result.answers,
                        docQuestionnaireCompletedAt: result.completedAt,
                        scenarioFlags: flags,
                      });
                      useDocumentVaultStore.getState().updateScenarioFlags(flags);
                      setShowDocQuestionnaire(false);
                    }}
                  />
                )}
                <div
                  ref={caseStrengthSectionRef}
                  className="animate-in fade-in slide-in-from-bottom-6 flex w-full flex-col items-center px-3 duration-1000 sm:px-4 md:px-0"
                >
                  {/* Questionnaire CTA - Commented out (dev option) */}
                  {/* {currentStep.step_key === "step_1_2" && !isDocQuestionnaireCompleted && (
                  <div className="max-w-3xl w-full mx-auto px-0 sm:px-2 md:px-4 pt-5 sm:pt-8 md:pt-14 pb-4 sm:pb-8 md:pb-12 flex flex-col gap-3">
                    <button
                      onClick={() => setShowDocQuestionnaire(true)}
                      className="w-full rounded-2xl border-2 border-primary bg-[rgba(59,125,216,0.06)] hover:bg-[rgba(59,125,216,0.12)] hover:shadow-[0_4px_20px_rgba(59,125,216,0.15)] hover:-translate-y-px transition-all cursor-pointer text-left group p-4 sm:p-6"
                    >
                      <div className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-primary mb-1 sm:mb-1.5">
                        Recommended · Takes 1 minute
                      </div>
                      <h3 className="text-sm sm:text-base font-semibold text-foreground mb-0.5 sm:mb-1 leading-snug">
                        Personalize Your Document Checklist
                      </h3>
                      <p className="text-xs sm:text-[13px] text-muted-foreground leading-relaxed mb-2 sm:mb-3">
                        Answer a few questions about your situation so we can add or remove
                        documents that apply to you specifically.
                      </p>
                      <div className="flex items-center gap-1.5 text-xs sm:text-[13px] font-semibold text-primary">
                        <span>Start Personalization</span>
                        <ArrowRight size={13} strokeWidth={2} />
                      </div>
                    </button>
                  </div>
                  )} */}

                  {/* Case Strength Tool — fixed right panel at xl; inline below xl */}
                  {currentStep.step_key === "step_1_2" && (
                    <>
                      {/* Keep the panel fixed until the document section reaches its end. */}
                      <FloatingSidePanel boundaryRef={caseStrengthSectionRef}>
                        <DocCaseStrengthMeter
                          documentItems={(currentStep as any).document_items}
                          uploadedDocuments={uploadedDocuments}
                          documentChecklist={state.documentChecklist}
                          docReviewStatus={
                            state.metadata?.docReviewStatus as Record<string, string> | undefined
                          }
                          docUploads={state.docUploads}
                          notes={state.notes}
                          eligibilityAnswers={
                            (state.answers?.["eligibility-suite"] as any) ??
                            (state.metadata?.["questAnswers_eligibility-suite"] as any)
                          }
                          contextLabel="Case Strength"
                          stepName="Petition Readiness"
                          defaultCollapsed={false}
                          onOpenGuide={setGuideOverlayUrl}
                        />
                      </FloatingSidePanel>

                      {/* Inline below content on smaller screens */}
                      <div className="mx-auto w-full max-w-3xl px-0 pb-4 sm:px-2 md:px-4 xl:hidden">
                        <DocCaseStrengthMeter
                          documentItems={(currentStep as any).document_items}
                          uploadedDocuments={uploadedDocuments}
                          documentChecklist={state.documentChecklist}
                          docReviewStatus={
                            state.metadata?.docReviewStatus as Record<string, string> | undefined
                          }
                          docUploads={state.docUploads}
                          notes={state.notes}
                          eligibilityAnswers={
                            (state.answers?.["eligibility-suite"] as any) ??
                            (state.metadata?.["questAnswers_eligibility-suite"] as any)
                          }
                          contextLabel="Case Strength"
                          stepName="Petition Readiness"
                          defaultCollapsed={true}
                          onOpenGuide={setGuideOverlayUrl}
                        />
                      </div>
                    </>
                  )}

                  {/* Document Cards — rendered by DocListSection below */}
                  {false &&
                    (() => {
                      const effectiveDocItems =
                        sId === "step_1_2" && questionnaireDocItems
                          ? questionnaireDocItems
                          : (currentStep as any).document_items || currentStep.document_items;
                      return (
                        <>
                          <div className="w-full max-w-[740px] px-0">
                            <div className="w-full">
                              {(() => {
                                const docItems = effectiveDocItems;
                                if (!docItems) return [];
                                const uniqueGroups = Array.from(
                                  new Set(docItems.map((d: any) => d.group || "Required Now"))
                                );
                                const defaultOrder = [
                                  "Required Now",
                                  "Required if Applicable",
                                  "USCIS Intake Order",
                                  "Supporting Evidence",
                                  "Gather Now for Later",
                                ];
                                return (uniqueGroups as string[]).sort((a, b) => {
                                  const idxA = defaultOrder.indexOf(a);
                                  const idxB = defaultOrder.indexOf(b);
                                  if (idxA !== -1 && idxB !== -1) return idxA - idxB;
                                  if (idxA !== -1) return -1;
                                  if (idxB !== -1) return 1;
                                  return a.localeCompare(b);
                                });
                              })().map((groupName) => {
                                const docItems = effectiveDocItems;
                                const groupItems = docItems?.filter(
                                  (d: any) => (d.group || "Required Now") === groupName
                                );

                                if (!groupItems || groupItems.length === 0) return null;

                                return (
                                  <div
                                    key={groupName}
                                    className="animate-in fade-in slide-in-from-bottom-4 mb-6 duration-700 sm:mb-8"
                                  >
                                    {/* Group Header */}
                                    <div className="mb-3 flex items-center gap-2 sm:mb-4 sm:gap-3">
                                      <span className="shrink-0 text-[10px] font-semibold tracking-[0.09em] whitespace-nowrap text-muted-foreground uppercase sm:text-[11px]">
                                        {groupName}
                                      </span>
                                      <div className="bg-primary/30 h-px min-w-0 flex-1" />
                                    </div>

                                    <div className="flex flex-col gap-2 sm:gap-2.5">
                                      {groupItems.map((doc: any, idx: number) => {
                                        const docReviewStatus =
                                          state.metadata?.docReviewStatus?.[doc.id];
                                        const isReviewed =
                                          docReviewStatus === "reviewed" ||
                                          state.documentChecklist[doc.name];
                                        const hasAttachment =
                                          state.docUploads[doc.name] || state.notes[doc.name];
                                        const isInProgress =
                                          (hasAttachment && !isReviewed) ||
                                          docReviewStatus === "in-progress";
                                        const isPetitioner = doc.tag === "petitioner";
                                        const isBeneficiary = doc.tag === "beneficiary";

                                        return (
                                          <div
                                            key={doc.id || idx}
                                            onClick={() => {
                                              const isPhotoBoothDoc =
                                                doc.id === "doc_passport_photos" ||
                                                doc.id === "passport-photos" ||
                                                doc.id === "photo-booth" ||
                                                doc.guideKey === "doc_passport_photos" ||
                                                doc.selectedGuideId === "doc_passport_photos" ||
                                                doc.name?.toLowerCase().includes("passport photo");
                                              const isTranslationDoc =
                                                doc.id === "doc_translations" ||
                                                doc.id === "translations" ||
                                                doc.id === "document-translation" ||
                                                doc.guideKey === "doc_translations" ||
                                                doc.selectedGuideId === "doc_translations" ||
                                                doc.name?.toLowerCase().includes("translation");
                                              const hasDocGuide =
                                                isPhotoBoothDoc ||
                                                isTranslationDoc ||
                                                Boolean(
                                                  doc.guideUrl && doc.guideUrl !== "/guides"
                                                ) ||
                                                Boolean(doc.id && inlineGuideData[doc.id]);

                                              setDocActionModal({
                                                isOpen: true,
                                                doc,
                                                title: doc.name,
                                                subtitle: doc.subtitle,
                                                hasGuide: hasDocGuide,
                                                onReadGuide: () => {
                                                  if (isPhotoBoothDoc) {
                                                    setToolOverlayHref("/passport");
                                                    if (actions.updateDocumentStatus && doc.id) {
                                                      actions.updateDocumentStatus(
                                                        doc.id,
                                                        "in-progress"
                                                      );
                                                    }
                                                    return;
                                                  }
                                                  if (isTranslationDoc) {
                                                    setToolOverlayHref("/document-translation");
                                                    if (actions.updateDocumentStatus && doc.id) {
                                                      actions.updateDocumentStatus(
                                                        doc.id,
                                                        "in-progress"
                                                      );
                                                    }
                                                    return;
                                                  }
                                                  if (doc.guideUrl && doc.guideUrl !== "/guides") {
                                                    setGuideOverlayUrl(doc.guideUrl);
                                                    if (actions.updateDocumentStatus && doc.id) {
                                                      actions.updateDocumentStatus(
                                                        doc.id,
                                                        "reviewed"
                                                      );
                                                    }
                                                  } else {
                                                    setSelectedGuideId(doc.id || null);
                                                    if (actions.updateDocumentStatus && doc.id) {
                                                      actions.updateDocumentStatus(
                                                        doc.id,
                                                        "in-progress"
                                                      );
                                                    }
                                                  }
                                                },
                                                onUpload: () => {
                                                  const defId = mapDocumentNameToId(doc.name);
                                                  setActiveUploadId(doc.id);
                                                  setActiveUploadType("doc");

                                                  if (!stepEntitlement.guard()) return;

                                                  const documentDef = ALL_DOCUMENTS.find(
                                                    (d) => d.id === defId
                                                  );
                                                  if (documentDef?.isDynamicCategory) {
                                                    setMultipleUploadModalState({
                                                      isOpen: true,
                                                      categoryId: defId,
                                                      documentName: doc.name,
                                                      options: documentDef.suggestions || [],
                                                    });
                                                  } else if (documentDef) {
                                                    openUploadModal(defId);
                                                  } else {
                                                    // Def not in ALL_DOCUMENTS – find parent dynamic category
                                                    const parentCat = ALL_DOCUMENTS.find(
                                                      (d) =>
                                                        d.isDynamicCategory &&
                                                        d.suggestions?.some(
                                                          (opt: string) =>
                                                            mapDocumentNameToId(opt) === defId
                                                        )
                                                    );
                                                    if (parentCat) {
                                                      setMultipleUploadModalState({
                                                        isOpen: true,
                                                        categoryId: parentCat.id,
                                                        documentName: doc.name,
                                                        options: parentCat.suggestions || [],
                                                      });
                                                    }
                                                  }
                                                },
                                              });
                                            }}
                                            className={`group hover:border-primary relative flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] px-3 py-3.5 shadow-[0_2px_12px_rgba(15,31,56,0.07),0_1px_3px_rgba(15,31,56,0.04)] transition-all hover:-translate-y-px hover:shadow-[0_8px_32px_rgba(15,31,56,0.12),0_2px_8px_rgba(15,31,56,0.06)] active:translate-y-0 active:shadow-[0_2px_12px_rgba(15,31,56,0.07),0_1px_3px_rgba(15,31,56,0.04)] sm:items-center sm:gap-4 sm:rounded-2xl sm:px-5 sm:py-5 ${
                                              isReviewed
                                                ? "border-blue-300/70 bg-blue-50/60 dark:border-blue-700/50 dark:bg-blue-950/30"
                                                : isInProgress
                                                  ? "border-amber-300/70 bg-amber-50/60 dark:border-amber-700/50 dark:bg-amber-950/30"
                                                  : "border-border bg-card"
                                            }`}
                                          >
                                            {/* Icon */}
                                            <div
                                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-all duration-300 sm:h-10 sm:w-10 ${
                                                isReviewed
                                                  ? "border-emerald-700 bg-emerald-700 text-white"
                                                  : isInProgress
                                                    ? "border-amber-300 bg-card text-amber-600 dark:border-amber-700/60 dark:text-amber-400"
                                                    : "text-primary border-border bg-primary/10"
                                              }`}
                                            >
                                              {isReviewed ? (
                                                <CheckCircle2
                                                  size={16}
                                                  strokeWidth={2.5}
                                                  className="sm:h-[18px] sm:w-[18px]"
                                                />
                                              ) : (
                                                (() => {
                                                  const iconSize = 16;
                                                  switch (doc.icon) {
                                                    case "ShieldCheck":
                                                      return <ShieldCheck size={iconSize} />;
                                                    case "User":
                                                      return <User size={iconSize} />;
                                                    case "FileText":
                                                      return <FileText size={iconSize} />;
                                                    case "FileCheck":
                                                      return <FileCheck size={iconSize} />;
                                                    case "MessageSquare":
                                                      return <MessageSquare size={iconSize} />;
                                                    case "Scale":
                                                      return <Scale size={iconSize} />;
                                                    case "Globe":
                                                      return <Globe size={iconSize} />;
                                                    case "ClipboardList":
                                                      return <ClipboardList size={iconSize} />;
                                                    case "Lock":
                                                      return <Lock size={iconSize} />;
                                                    case "Camera":
                                                      return <Camera size={iconSize} />;
                                                    default:
                                                      return <FileText size={iconSize} />;
                                                  }
                                                })()
                                              )}
                                            </div>

                                            {/* Content */}
                                            <div className="min-w-0 flex-1">
                                              <h3 className="mb-0.5 truncate text-[13px] leading-snug font-semibold text-foreground sm:text-[15px]">
                                                {doc.name}
                                              </h3>
                                              <p className="mb-1.5 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground sm:mb-2 sm:truncate sm:text-[13px]">
                                                {doc.subtitle}
                                              </p>
                                              <div className="flex flex-wrap gap-1 sm:gap-1.5">
                                                {doc.tag && (
                                                  <span
                                                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.04em] sm:px-2 sm:text-[11px] ${
                                                      isPetitioner
                                                        ? "text-primary bg-primary/10"
                                                        : isBeneficiary
                                                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                                                          : "bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300"
                                                    }`}
                                                  >
                                                    {doc.tag.charAt(0).toUpperCase() +
                                                      doc.tag.slice(1)}
                                                  </span>
                                                )}
                                                {isBeneficiary && (
                                                  <span className="rounded-full bg-purple-50 px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.04em] text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 sm:px-2 sm:text-[11px]">
                                                    Rahvana Guide
                                                  </span>
                                                )}
                                              </div>
                                            </div>

                                            {/* Status + Actions */}
                                            <div className="mt-0.5 flex shrink-0 items-center gap-1.5 self-start sm:mt-0 sm:self-center">
                                              {/* Status Badge */}
                                              {(() => {
                                                const defId = mapDocumentNameToId(doc.name);
                                                const vaultMatch = findVaultDocForItem(
                                                  doc.name,
                                                  defId,
                                                  uploadedDocuments
                                                );
                                                const isUploadedInVault = !!vaultMatch;
                                                const uploadedDoc = vaultMatch;
                                                const isDeleting = uploadedDoc
                                                  ? isDeletingIds.includes(uploadedDoc.id)
                                                  : false;

                                                if (isDeleting) return null;

                                                const displayStatus = isUploadedInVault
                                                  ? "Uploaded"
                                                  : isReloadingDocs
                                                    ? "Checking..."
                                                    : isReviewed
                                                      ? "Reviewed"
                                                      : isInProgress
                                                        ? "In progress"
                                                        : "Not started";

                                                const statusClasses = isUploadedInVault
                                                  ? "bg-emerald-50 text-emerald-700 border-emerald-300/70 font-bold shadow-sm dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50"
                                                  : isReloadingDocs
                                                    ? "bg-muted/30 text-muted-foreground border-muted-foreground/20 animate-pulse"
                                                    : isReviewed
                                                      ? "bg-emerald-50 text-emerald-700 border-emerald-300/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50"
                                                      : isInProgress
                                                        ? "bg-amber-50 text-amber-700 border-amber-300/70 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50"
                                                        : "bg-card text-muted-foreground border-border hover:border-primary hover:text-primary";

                                                return (
                                                  <div
                                                    className={`xs:flex hidden rounded-full border px-2 py-1 text-[10px] font-medium tracking-normal whitespace-nowrap transition-all sm:px-3 sm:text-[12px] ${statusClasses}`}
                                                  >
                                                    {displayStatus}
                                                  </div>
                                                );
                                              })()}

                                              {/* Upload State / Dropdown */}
                                              {(() => {
                                                const defId = mapDocumentNameToId(doc.name);
                                                const uploadedDoc = findVaultDocForItem(
                                                  doc.name,
                                                  defId,
                                                  uploadedDocuments
                                                );
                                                const isDeleting = uploadedDoc
                                                  ? isDeletingIds.includes(uploadedDoc.id)
                                                  : false;

                                                if (isReloadingDocs && !uploadedDoc) {
                                                  return (
                                                    <div className="text-muted-foreground flex animate-pulse items-center gap-1 px-2 py-1 text-[11px] font-medium">
                                                      <div className="border-muted-foreground/30 border-t-muted-foreground h-2.5 w-2.5 animate-spin rounded-full border-2" />
                                                      <span className="hidden sm:inline">
                                                        Checking...
                                                      </span>
                                                    </div>
                                                  );
                                                }

                                                if (isDeleting) {
                                                  return (
                                                    <div className="flex animate-pulse items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-500">
                                                      <div className="h-2.5 w-2.5 animate-spin rounded-full border-2 border-red-500/30 border-t-red-500" />
                                                      <span className="hidden sm:inline">
                                                        Deleting...
                                                      </span>
                                                    </div>
                                                  );
                                                }

                                                if (uploadedDoc) {
                                                  return (
                                                    <DropdownMenu>
                                                      <DropdownMenuTrigger asChild>
                                                        <button
                                                          onClick={(e) => e.stopPropagation()}
                                                          className="hover:bg-muted text-muted-foreground hover:text-foreground hover:border-muted-foreground/20 flex h-7 w-7 items-center justify-center rounded-full border border-transparent transition-colors sm:h-8 sm:w-8"
                                                        >
                                                          <MoreVertical
                                                            size={15}
                                                            className="sm:h-[18px] sm:w-[18px]"
                                                          />
                                                        </button>
                                                      </DropdownMenuTrigger>
                                                      <DropdownMenuContent
                                                        side="top"
                                                        align="end"
                                                        className="border-muted/20 w-[130px] rounded-xl shadow-xl sm:w-[140px]"
                                                      >
                                                        <DropdownMenuItem
                                                          onClick={(e) => {
                                                            e.stopPropagation();
                                                            window.open(
                                                              `/api/documents/${uploadedDoc.id}/download`,
                                                              "_blank"
                                                            );
                                                          }}
                                                          className="flex cursor-pointer items-center gap-2 py-2 text-[12px] font-medium sm:py-2.5 sm:text-[13px]"
                                                        >
                                                          <Eye
                                                            size={14}
                                                            className="text-primary sm:h-4 sm:w-4"
                                                          />
                                                          Preview
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                          onClick={(e) => {
                                                            e.stopPropagation();
                                                            setDocumentToDelete({
                                                              id: uploadedDoc.id,
                                                              name: doc.name,
                                                            });
                                                          }}
                                                          className="flex cursor-pointer items-center gap-2 py-2 text-[12px] font-medium text-red-600 focus:bg-red-50 focus:text-red-700 sm:py-2.5 sm:text-[13px]"
                                                        >
                                                          <Trash2
                                                            size={14}
                                                            className="sm:h-4 sm:w-4"
                                                          />
                                                          Delete
                                                        </DropdownMenuItem>
                                                      </DropdownMenuContent>
                                                    </DropdownMenu>
                                                  );
                                                }

                                                return null;
                                              })()}
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* Footer Disclaimer */}
                          <div className="mx-3 mt-10 mb-5 w-full max-w-[740px] rounded-xl bg-muted/50 px-4 py-3.5 text-center leading-relaxed text-muted-foreground sm:mx-0 sm:mt-12 sm:mb-6 sm:px-5 sm:py-4">
                            <span className="block text-[10px] leading-relaxed sm:text-[12px]">
                              Rahvana provides structured guidance only. This is not legal advice.{" "}
                              {/* <br className="hidden sm:block" /> */}
                              Consult a licensed immigration attorney for case-specific decisions.
                            </span>
                          </div>
                        </>
                      );
                    })()}

                  {/* DocListSection — standardised doc-upload UI for step_1_2 */}
                  {(() => {
                    const effectiveDocItems =
                      sId === "step_1_2" && questionnaireDocItems
                        ? questionnaireDocItems
                        : (currentStep as any).document_items || currentStep.document_items;
                    if (!effectiveDocItems) return null;

                    const ICON_MAP: Record<string, string> = {
                      ShieldCheck: "police",
                      User: "user",
                      FileText: "file-text",
                      FileCheck: "file-text",
                      MessageSquare: "message",
                      Scale: "prior-marriage",
                      Globe: "translations",
                      ClipboardList: "clipboard",
                      Lock: "police",
                      Camera: "camera",
                    };
                    const BADGE_MAP: Record<string, string> = {
                      "Required Now": "req",
                      "USCIS Intake Order": "req",
                      "Required if Applicable": "cond",
                      "Supporting Evidence": "cond",
                      "Gather Now for Later": "Recommended",
                    };
                    const GROUP_ORDER = [
                      "Required Now",
                      "Required if Applicable",
                      "USCIS Intake Order",
                      "Supporting Evidence",
                      "Gather Now for Later",
                    ];

                    const docReviewStatus =
                      (state.metadata?.docReviewStatus as Record<string, string>) || {};
                    const step1_2Status: Record<string, string> = {
                      ...docReviewStatus,
                    };
                    for (const doc of effectiveDocItems) {
                      if (!step1_2Status[doc.id] && state.documentChecklist[doc.name]) {
                        step1_2Status[doc.id] = "reviewed";
                      }
                    }

                    const grouped: Record<string, any[]> = {};
                    for (const doc of effectiveDocItems) {
                      const g = doc.group || "Required Now";
                      if (!grouped[g]) grouped[g] = [];
                      grouped[g].push({
                        id: doc.id,
                        icon: ICON_MAP[doc.icon] || "file-text",
                        title: doc.name,
                        sub: doc.subtitle,
                        tags: doc.tag
                          ? [
                              doc.tag === "petitioner"
                                ? "pet"
                                : doc.tag === "beneficiary"
                                  ? "bene"
                                  : doc.tag === "both"
                                    ? "both"
                                    : "3p",
                            ]
                          : [],
                        guideUrl: doc.guideUrl,
                      });
                    }
                    const step1_2Groups = GROUP_ORDER.filter((g) => grouped[g]).map((g) => ({
                      id: g.replace(/\s+/g, "-").toLowerCase(),
                      label: g,
                      badge: BADGE_MAP[g] || "req",
                      items: grouped[g],
                    }));

                    return (
                      <div className="mb-10 w-full max-w-[740px] px-0">
                        <h1 className="mb-2 text-[clamp(28px,4vw,36px)] font-bold text-foreground">
                          Gather Required Documents
                        </h1>
                        <p className="mb-4 text-[14px] leading-relaxed text-[var(--rv-ch1-accent)] sm:text-[16px]">
                          Prepare the documents needed for your petition. Open each item to see
                          exactly what is needed, where to get it, and what to watch out for.
                        </p>
                        <DocListSection
                          groups={step1_2Groups}
                          docsStatus={step1_2Status}
                          uploadedDocuments={uploadedDocuments}
                          isDeletingIds={isDeletingIds}
                          isReloadingDocs={isReloadingDocs}
                          getVaultId={(item) => mapDocumentNameToId(item.title)}
                          findVaultDoc={(item, docs) =>
                            findVaultDocForItem(item.title, mapDocumentNameToId(item.title), docs)
                          }
                          showTags
                          onItemClick={(item) => {
                            const isPhotoBoothItem =
                              item.id === "doc_passport_photos" ||
                              item.id === "passport-photos" ||
                              item.id === "photo-booth" ||
                              item.guideKey === "doc_passport_photos" ||
                              item.selectedGuideId === "doc_passport_photos" ||
                              item.title?.toLowerCase().includes("passport photo");
                            const isTranslationItem =
                              item.id === "doc_translations" ||
                              item.id === "translations" ||
                              item.id === "document-translation" ||
                              item.guideKey === "doc_translations" ||
                              item.selectedGuideId === "doc_translations" ||
                              item.title?.toLowerCase().includes("translation");
                            const hasDocGuide =
                              isPhotoBoothItem ||
                              isTranslationItem ||
                              Boolean(item.guideUrl && item.guideUrl !== "/guides") ||
                              Boolean(item.id && inlineGuideData[item.id]);

                            setDocActionModal({
                              isOpen: true,
                              doc: { ...item, name: item.title },
                              title: item.title,
                              subtitle: item.sub,
                              hasGuide: hasDocGuide,
                              onReadGuide: () => {
                                if (isPhotoBoothItem) {
                                  setToolOverlayHref("/passport");
                                  if (actions.updateDocumentStatus && item.id) {
                                    actions.updateDocumentStatus(item.id, "in-progress");
                                  }
                                  return;
                                }
                                if (isTranslationItem) {
                                  setToolOverlayHref("/document-translation");
                                  if (actions.updateDocumentStatus && item.id) {
                                    actions.updateDocumentStatus(item.id, "in-progress");
                                  }
                                  return;
                                }
                                if (item.guideUrl && item.guideUrl !== "/guides") {
                                  setGuideOverlayUrl(item.guideUrl);
                                  if (actions.updateDocumentStatus && item.id)
                                    actions.updateDocumentStatus(item.id, "reviewed");
                                } else {
                                  setSelectedGuideId(item.id || null);
                                  if (actions.updateDocumentStatus && item.id)
                                    actions.updateDocumentStatus(item.id, "in-progress");
                                }
                              },
                              onUpload: () => {
                                const defId = mapDocumentNameToId(item.title);
                                setActiveUploadId(item.id);
                                setActiveUploadType("doc");
                                if (!stepEntitlement.guard()) return;
                                const documentDef = ALL_DOCUMENTS.find((d) => d.id === defId);

                                if (documentDef?.isDynamicCategory) {
                                  setMultipleUploadModalState({
                                    isOpen: true,
                                    categoryId: defId,
                                    documentName: item.title,
                                    options: documentDef.suggestions || [],
                                  });
                                } else if (documentDef) {
                                  openUploadModal(defId);
                                } else {
                                  // Def not in ALL_DOCUMENTS – find parent dynamic category
                                  const parentCat = ALL_DOCUMENTS.find(
                                    (d) =>
                                      d.isDynamicCategory &&
                                      d.suggestions?.some(
                                        (opt: string) => mapDocumentNameToId(opt) === defId
                                      )
                                  );
                                  if (parentCat) {
                                    setMultipleUploadModalState({
                                      isOpen: true,
                                      categoryId: parentCat.id,
                                      documentName: item.title,
                                      options: parentCat.suggestions || [],
                                    });
                                  }
                                }
                              },
                            });
                          }}
                          onPreview={(uploadedDocId) =>
                            window.open(`/api/documents/${uploadedDocId}/download`, "_blank")
                          }
                          onDelete={(id, name) => setDocumentToDelete({ id, name })}
                          progressLabel="reviewed"
                        />
                        <div className="mt-10 rounded-xl bg-muted/50 px-4 py-3.5 text-center leading-relaxed text-muted-foreground sm:px-5 sm:py-4">
                          <span className="block text-[10px] leading-relaxed sm:text-[12px]">
                            Rahvana provides structured guidance only. This is not legal advice.{" "}
                            {/* <br className="hidden sm:block" /> */}
                            Consult a licensed immigration attorney for case-specific decisions.
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </>
            ) : currentStep.step_type === "filing" ? (
              <div className="animate-in fade-in slide-in-from-bottom-6 flex w-full flex-col items-center duration-1000">
                <div className={JOURNEY_STEP_SHELL}>
                  <h1 className="mt-0 mb-1 text-[clamp(28px,4vw,36px)] leading-[1.15] font-bold tracking-tight text-foreground">
                    {currentStep.step_name}
                  </h1>
                  <p className="mb-3.5 max-w-[500px] text-[15px] leading-[1.65] text-muted-foreground sm:mb-[28px]">
                    {currentStep.filing_data?.subtitle || currentStep.step_description}
                  </p>

                  <div className="mb-3.5 flex flex-wrap gap-[8px] sm:mb-8">
                    <span className="text-primary rounded-full border border-primary/30 bg-primary/10 px-[12px] py-[5px] text-[11px] font-semibold tracking-[0.06em] uppercase">
                      Petitioner
                    </span>
                    <span className="rounded-full border border-purple-300/60 bg-purple-50 px-[12px] py-[5px] text-[11px] font-semibold tracking-[0.06em] text-purple-700 uppercase dark:border-purple-700/50 dark:bg-purple-950/40 dark:text-purple-300">
                      Decision · Form I-130
                    </span>
                  </div>

                  {isLocked ? (
                    <div
                      className={`animate-in zoom-in-95 mb-2.5 flex items-center gap-[16px] rounded-[14px] border-2 border-transparent p-[18px_16px] duration-300 sm:mb-[20px] sm:p-[22px_20px] ${state.metadata.filingMethod === "online" ? "border-emerald-900 bg-emerald-800 dark:bg-emerald-900" : "border-indigo-950 bg-indigo-900 dark:bg-indigo-950"}`}
                    >
                      <div
                        className={`flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full text-[18px] font-bold ${state.metadata.filingMethod === "online" ? "bg-emerald-300 text-emerald-950" : "bg-indigo-300 text-indigo-950"}`}
                      >
                        {state.metadata.filingMethod === "online" ? (
                          "✓"
                        ) : (
                          <Mail size={20} strokeWidth={2.5} />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`mb-[3px] text-[10px] font-bold tracking-widest uppercase ${state.metadata.filingMethod === "online" ? "text-emerald-300" : "text-indigo-300"}`}
                        >
                          Filing method selected
                        </div>
                        <h3 className="mb-[2px] text-[19px] leading-[1.2] font-medium text-white">
                          {state.metadata.filingMethod === "online"
                            ? "File Online"
                            : "File by Mail"}
                        </h3>
                        <div className="text-[12px] leading-tight text-white/65">
                          {state.metadata.filingMethod === "online"
                            ? "$625 · myUSCIS account · instant receipt number"
                            : "$675 · physical packet · mailed to USCIS"}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setIsLocked(false);
                          actions.updateMetadata({
                            filingMethodConfirmed: false,
                          });
                        }}
                        className="shrink-0 rounded-full border-[1.5px] border-white/30 px-[14px] py-[7px] text-[12px] font-semibold whitespace-nowrap text-white/80 transition-all hover:border-white/60 hover:bg-white/15 hover:text-white"
                      >
                        Change
                      </button>
                    </div>
                  ) : (
                    <div className="w-full">
                      <div className="mb-[14px] text-[12px] font-semibold tracking-[0.07em] text-muted-foreground uppercase">
                        Select your filing method
                      </div>
                      <div className="mb-[16px] grid grid-cols-1 gap-[12px] md:grid-cols-2">
                        {currentStep.filing_data?.methods.map((method) => {
                          const isSelected = state.metadata.filingMethod === method.id;
                          const isOnline = method.id === "online";

                          const pIdleBg = isOnline
                            ? "bg-emerald-50 dark:bg-emerald-950/30"
                            : "bg-indigo-50 dark:bg-indigo-950/30";
                          const pIdleBorder = isOnline
                            ? "border-emerald-300 dark:border-emerald-700/60"
                            : "border-indigo-300 dark:border-indigo-700/60";
                          const pIdleText = isOnline
                            ? "text-emerald-800 dark:text-emerald-200"
                            : "text-indigo-800 dark:text-indigo-200";
                          const pIdleSub = isOnline
                            ? "text-emerald-800/70 dark:text-emerald-200/70"
                            : "text-indigo-800/70 dark:text-indigo-200/70";
                          const pIdleBull = isOnline
                            ? "text-emerald-800/80 dark:text-emerald-200/80"
                            : "text-indigo-800/80 dark:text-indigo-200/80";

                          const pSelBg = isOnline
                            ? "bg-emerald-800 dark:bg-emerald-900"
                            : "bg-indigo-900 dark:bg-indigo-950";
                          const pSelFee = isOnline
                            ? "bg-emerald-300 text-emerald-950"
                            : "bg-indigo-300 text-indigo-950";
                          const pSelText = isOnline ? "text-emerald-300" : "text-indigo-300";
                          const shadowLight = isOnline
                            ? "rgba(14,92,66,0.18)"
                            : "rgba(46,31,114,0.18)";

                          return (
                            <button
                              key={method.id}
                              onClick={() =>
                                actions.updateMetadata({
                                  filingMethod: method.id,
                                })
                              }
                              className={`relative rounded-[14px] border-2 p-[22px_20px_20px] text-left transition-all duration-[0.24s] select-none ${
                                isSelected
                                  ? `${pSelBg} border-transparent shadow-[0_0_0_3px_${shadowLight},0_8px_32px_rgba(15,31,56,0.13),0_2px_8px_rgba(15,31,56,0.06)] -translate-y-[2px] transform`
                                  : `${pIdleBg} ${pIdleBorder} hover:-translate-y-px hover:shadow-[0_8px_32px_rgba(15,31,56,0.13),0_2px_8px_rgba(15,31,56,0.06)]`
                              }`}
                            >
                              <div
                                className={`absolute top-[13px] right-[13px] flex h-[22px] w-[22px] items-center justify-center rounded-full text-[11px] font-bold transition-opacity duration-[0.24s] ${isSelected ? `opacity-100 ${pSelFee}` : "opacity-0"}`}
                              >
                                ✓
                              </div>

                              <div
                                className={`mb-[10px] text-[10px] font-bold tracking-widest uppercase transition-colors duration-[0.24s] ${isSelected ? pSelText : pIdleText}`}
                              >
                                {isOnline ? "Online Filing" : "Paper Filing"}
                              </div>
                              <h3
                                className={`mb-[8px] text-[20px] leading-[1.2] transition-colors duration-[0.24s] ${isSelected ? "text-white" : pIdleText}`}
                              >
                                {method.name}
                              </h3>
                              <div
                                className={`mb-[2px] text-[30px] font-bold tracking-[-0.01em] transition-colors duration-[0.24s] ${isSelected ? "text-white" : pIdleText}`}
                              >
                                {method.price}
                              </div>
                              <div
                                className={`mb-[16px] text-[12px] transition-colors duration-[0.24s] ${isSelected ? "text-white/70" : pIdleSub}`}
                              >
                                {method.subtitle}
                              </div>
                              <ul className="flex flex-col gap-[6px]">
                                {method.features.map((f, i) => (
                                  <li
                                    key={i}
                                    className={`flex items-start gap-[6px] text-[12px] leading-[1.45] transition-colors duration-[0.24s] ${isSelected ? "text-white/70" : pIdleBull}`}
                                  >
                                    <div
                                      className={`mt-[5px] h-[4px] w-[4px] shrink-0 rounded-full transition-colors duration-[0.24s] ${isSelected ? (isOnline ? "bg-emerald-300" : "bg-indigo-300") : (isOnline ? "bg-emerald-700 dark:bg-emerald-400" : "bg-indigo-700 dark:bg-indigo-400")}`}
                                    />
                                    <span>{f}</span>
                                  </li>
                                ))}
                              </ul>
                            </button>
                          );
                        })}
                      </div>

                      <div className="mb-3 flex flex-col gap-[10px] sm:mb-[28px]">
                        <button
                          onClick={() => handleConfirmation(state.metadata.filingMethod as string)}
                          className={`w-full transform rounded-[14px] p-[15px_24px] text-[15px] font-semibold text-white shadow-sm transition-all duration-[0.24s] ${!state.metadata.filingMethod ? "hidden" : "block"} ${
                            state.metadata.filingMethod === "online"
                              ? "bg-emerald-800 hover:-translate-y-px hover:bg-emerald-900 hover:shadow-[0_6px_24px_rgba(14,92,66,0.35)]"
                              : "bg-indigo-900 hover:-translate-y-px hover:bg-indigo-950 hover:shadow-[0_6px_24px_rgba(46,31,114,0.35)]"
                          }`}
                        >
                          Confirm:{" "}
                          {state.metadata.filingMethod === "online"
                            ? "File Online"
                            : "File by Mail"}{" "}
                          →
                        </button>

                        <button
                          onClick={() => {
                            setShowQuiz(true);
                            setQuizScreenIdx(0);
                            setQuizAnswers({});
                            setQuizResult(null);
                          }}
                          className="hover:border-primary hover:text-primary hover:bg-primary/[0.08] group flex max-w-full items-center justify-center gap-2 self-center rounded-[12px] border-[1.5px] border-border bg-card px-4 py-2.5 text-[12.5px] font-medium text-muted-foreground transition-all active:scale-[0.99] sm:gap-[9px] sm:rounded-[14px] sm:bg-transparent sm:px-6 sm:py-3 sm:text-[14px]"
                        >
                          <div className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-[1.5px] border-current text-[10px] font-bold sm:h-[20px] sm:w-[20px] sm:text-[11px]">
                            ?
                          </div>
                          <span className="text-center leading-snug">
                            Not sure? Help me choose the right method
                          </span>
                        </button>
                      </div>

                      <p className="m-0 mt-2.5 rounded-[9px] bg-muted/50 p-[12px_16px] text-[12px] leading-[1.6] text-muted-foreground sm:mt-4">
                        {currentStep.filing_data?.footerNote ||
                          "Fees as of March 2026 per the USCIS G-1055 fee schedule. Processing time is the same for both methods. Always verify at uscis.gov before filing."}
                      </p>
                    </div>
                  )}

                  {currentStep.tool_data?.disclaimer && (
                    <div className="m-0 mt-2.5 rounded-[9px] bg-muted/50 p-[12px_16px] text-[12px] leading-[1.6] text-muted-foreground sm:mt-4">
                      <span>{currentStep.tool_data.disclaimer}</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div
                className={`animate-in fade-in zoom-in-95 mx-auto w-full max-w-[680px] rounded-[20px] border border-border bg-card p-4 shadow-xl shadow-black/5 duration-700 sm:rounded-[28px] sm:p-8 md:rounded-[32px] md:p-12 lg:p-20 ${isChapter1 ? "step-modal-spacing" : ""}`}
              >
                <div
                  className={`mb-4 text-[11px] font-bold tracking-[0.2em] uppercase opacity-70 ${isChapter1 ? "text-[var(--rv-ch1-accent)]" : "text-primary"}`}
                >
                  Case Update
                </div>
                <h1
                  className={`text-[clamp(26px,4vw,34px)] leading-[1.2] font-black ${isChapter1 ? "text-[var(--rv-ch1-accent)]" : "text-foreground"}`}
                >
                  {currentStep.step_name}
                </h1>
                <p
                  className={`mb-[28px] max-w-[500px] text-[15px] leading-[1.65] ${isChapter1 ? "text-[var(--rv-ch1-accent)]/80" : "text-muted-foreground"}`}
                >
                  {currentStep.step_description}
                </p>

                {currentStep.actions && currentStep.actions.length > 0 && (
                  <div className="mb-12 space-y-3">
                    <div className="mb-6 flex items-center gap-4">
                      <span className="text-[12px] font-bold tracking-widest text-muted-foreground uppercase">
                        Key Tasks
                      </span>
                      <div className="bg-primary/30 h-px flex-1" />
                    </div>
                    {currentStep.actions.map((act: string, i: number) => (
                      <div
                        key={i}
                        className="group hover:border-primary flex gap-4 rounded-[20px] border border-border bg-muted/30 p-5 transition-all"
                      >
                        <div className="group-hover:border-primary mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-border bg-card transition-colors">
                          <div className="bg-primary/30 group-hover:bg-primary h-1.5 w-1.5 rounded-full" />
                        </div>
                        <span className="text-[16px] font-bold tracking-tight text-foreground">
                          {act}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            {currentStep.step_type !== "tool" && renderCitationsSection()}
          </div>
        </div>
      )}

      {/* Redesigned Bottom Navigation Footer */}
      <footer className="absolute right-0 bottom-0 left-0 z-40 flex h-[58px] shrink-0 items-center gap-3 border-t border-border bg-card px-4 shadow-[0_-4px_20px_rgba(0,0,0,0.03)]">
        {/* Prev */}
        <button
          onClick={() => {
            if (prevStepLock.isLocked) {
              const psId = prevStep
                ? (prevStep as any).step_key || (prevStep as any).id
                : undefined;
              setUpgradeModalFeature(
                prevStepLock.feature || getModalFeatureForTier(prevStepLock.requiredPlan!, psId)
              );
              return;
            }
            prevStep && handleNavigate((prevStep as any).step_key || (prevStep as any).id);
          }}
          className={`flex shrink-0 items-center gap-1.5 rounded-[10px] border-[1.5px] border-border px-4 py-2 text-[13px] font-medium text-muted-foreground transition-all hover:border-foreground/50 hover:text-foreground ${!prevStep ? "pointer-events-none invisible" : ""} ${prevStepLock.isLocked ? "opacity-90 saturate-[0.8]" : ""}`}
        >
          {prevStepLock.isLocked && <Lock size={12} className="mr-1" />}
          <ArrowLeft size={13} strokeWidth={2.5} />
          Prev
        </button>

        {/* Progress */}
        <div className="flex flex-1 items-center gap-2 transition-all duration-300">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className="from-primary to-primary/70 h-full rounded-full bg-gradient-to-r transition-all duration-500 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="text-[11px] font-semibold whitespace-nowrap text-muted-foreground">
            {localIdx + 1} / {activeStepsInChapter.length}
          </span>
        </div>

        {/* Next: only once this step is complete. On a per-person step that means
            everyone counted on it is done, not just the person shown. */}
        {nextStep && state.completedSteps.has(sId) && (
          <button
            onClick={() => {
              if (nextStepLock.isLocked) {
                const nsId = (nextStep as any).step_key || (nextStep as any).id;
                setUpgradeModalFeature(
                  nextStepLock.feature || getModalFeatureForTier(nextStepLock.requiredPlan!, nsId)
                );
                return;
              }
              handleNavigate((nextStep as any).step_key || (nextStep as any).id);
            }}
            className={`bg-primary shadow-primary/20 flex shrink-0 items-center gap-[5px] rounded-[10px] px-[18px] py-[9px] text-[13px] font-semibold text-white shadow-sm transition-all hover:brightness-110 active:scale-95 ${nextStepLock.isLocked ? "opacity-90 saturate-[0.8]" : ""}`}
          >
            {nextStepLock.isLocked && <Lock size={12} className="mr-1" />}
            Next
            <ArrowRight size={12} strokeWidth={2.5} />
          </button>
        )}
      </footer>

      {/* Sponsorship Calculator now launches through the shared roadmap toolbox (onLaunchTool →
          RoadmapLayoutEngine.activeToolKey → EmbeddedToolContainer) so it renders inline
          under the RoadmapLayoutEngine breadcrumb, consistent with Medical / PCC / Translation.
          The draft/result are persisted to metadata and the step auto-completed by
          EmbeddedToolContainer.onSave via autoCompleteStepKey. */}

      {/* Medical / PCC now launch through the shared roadmap toolbox (onLaunchTool →
          RoadmapLayoutEngine.activeToolKey → EmbeddedToolContainer) so they render inline
          under the RoadmapLayoutEngine breadcrumb, consistent with Document Translation.
          The service record is persisted and the step auto-completed by
          EmbeddedToolContainer.autoCompleteStepKey on save. */}

      {/* Global Modals */}
      <CredentialFormModal
        isOpen={isWalletFormOpen}
        onClose={() => setIsWalletFormOpen(false)}
        journeyId={state.backendId || (state as any).journeyId || ""}
        portalType={walletPortalType}
        mode={walletMode}
        icon={
          walletPortalType === "USCIS" ? (
            <ShieldCheck className="text-teal-600" />
          ) : walletPortalType === "COURIER" ? (
            <Truck className="text-primary" />
          ) : (
            <Zap className="text-amber-500" />
          )
        }
        initialData={(() => {
          const creds =
            walletPortalType === "USCIS"
              ? uscisCredentials
              : walletPortalType === "COURIER"
                ? courierCredentials
                : ceacCredentials;
          return creds
            ? {
                username: creds.username,
                password: creds.password || "",
                nvcCaseNumber: creds.nvc_case_number || "",
                nvcInvoiceId: creds.nvc_invoice_id || "",
                securityQuestions: creds.security_questions.map((sq) => ({
                  id: sq.id,
                  question: sq.question,
                  answer: sq.answer || "",
                })),
              }
            : undefined;
        })()}
        onSubmit={handleSaveCredentials}
        isSubmitting={isSubmittingCreds}
      />

      <ViewCredentialModal
        isOpen={isWalletViewOpen}
        onClose={() => setIsWalletViewOpen(false)}
        portalType={walletPortalType}
        credential={
          walletPortalType === "USCIS"
            ? uscisCredentials
            : walletPortalType === "COURIER"
              ? courierCredentials
              : ceacCredentials
        }
        icon={
          <ShieldCheck
            className={walletPortalType === "COURIER" ? "text-indigo-600" : "text-primary"}
          />
        }
        onRevealPassword={handleRevealPassword}
        onRevealAnswer={handleRevealAnswer}
        onRevealCaseNumber={async () => ""}
        onRevealInvoiceId={async () => ""}
        onEdit={() => {
          setWalletMode("edit");
          setIsWalletViewOpen(false);
          setIsWalletFormOpen(true);
        }}
        onDelete={() => {
          setShowDeleteConfirmation(true);
        }}
      />

      {previousUscis && (
        <ImportUscisModal
          open={isImportUscisModalOpen}
          onOpenChange={setIsImportUscisModalOpen}
          username={previousUscis.username}
          sourceJourneyType={previousUscis.journeyType}
          onConfirm={handleConfirmImportUscis}
          onDecline={handleDeclineImportUscis}
          loading={isSubmittingCreds}
        />
      )}

      {upgradeModalFeature && (
        <UpgradeModal
          feature={upgradeModalFeature}
          currentTier={effectiveTier}
          onClose={() => setUpgradeModalFeature(null)}
        />
      )}

      {renderDocActionModal()}

      <ConfirmationModal
        open={showPrerequisiteModal}
        onOpenChange={setShowPrerequisiteModal}
        title="Incomplete Prerequisite"
        description="Please complete Step 1 (Determine Eligibility) before accessing Step 2. Your eligibility answers are needed to customize your document checklist."
        confirmText="Go to Step 1"
        onConfirm={() => {
          setShowPrerequisiteModal(false);
          handleNavigate("step_1_1");
        }}
      />

      <ConfirmationModal
        open={showDeleteConfirmation}
        onOpenChange={setShowDeleteConfirmation}
        title="Delete Credentials"
        description="Are you sure you want to delete these credentials? This action cannot be undone."
        cancelText="Cancel"
        confirmText="Delete"
        confirmVariant="danger"
        onConfirm={async () => {
          await handleDeleteCredentials(walletPortalType);
          setShowDeleteConfirmation(false);
          setIsWalletViewOpen(false);
        }}
        loading={isSubmittingCreds}
      />

      {/* Global Document Delete Confirmation Modal */}
      <ConfirmationModal
        open={!!documentToDelete}
        onOpenChange={(open) => !open && setDocumentToDelete(null)}
        title="Delete Document"
        description={`Are you sure you want to permanently delete "${documentToDelete?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        confirmVariant="danger"
        onConfirm={async () => {
          if (!documentToDelete) return;
          const docId = documentToDelete.id;
          // Close modal immediately so UI drops back to "Deleting..." spinner inline
          setDocumentToDelete(null);

          try {
            await deleteDocument(docId);
            showToast("Document deleted successfully", "success");
          } catch (err) {
            showToast(`${msg(E.VAULT_DELETE_FAILED)}`, "error");
          }
        }}
      />

      <NvcFeeModal
        isOpen={isNvcFeeModalOpen}
        onClose={() => setIsNvcFeeModalOpen(false)}
        data={nvcFeeData}
        onSave={handleSaveNvcFee}
        applicants={
          normJourneyType === "F4"
            ? activeApplicants
                .filter((a) => a.status === "active")
                .map((a) => ({
                  id: a.id,
                  name: a.fullName || t(`journeyApplicants.relation.${a.relation}`),
                  relationship: a.relation,
                  isPrincipal: a.id === "principal",
                }))
            : undefined
        }
      />

      <CeacCredsModal
        isOpen={isCeacModalOpen}
        onClose={() => setIsCeacModalOpen(false)}
        onSave={handleSaveCredentials}
        initialData={ceacCredentials}
        isSubmitting={isSubmittingCreds}
      />

      {isCitationsModalOpen && (
        <div className="animate-in fade-in fixed inset-0 z-300 flex items-center justify-center bg-black/50 p-5 backdrop-blur-xs duration-200">
          <div className="animate-in slide-in-from-bottom-4 w-full max-w-[500px] overflow-hidden rounded-[16px] border border-border bg-card shadow-[0_24px_80px_rgba(12,27,51,0.32),0_4px_20px_rgba(12,27,51,0.16)] duration-300">
            <div className="mb-2 flex items-center justify-between gap-3 p-4 pb-0 sm:mb-2 sm:p-5 sm:pb-0">
              <div className="flex items-center gap-2.5">
                <Book className="text-primary h-5 w-5 shrink-0" strokeWidth={2.5} />
                <h2 className="text-[17px] leading-snug font-bold text-foreground sm:text-[20px]">
                  Official References &amp; Citations
                </h2>
              </div>
              <button
                onClick={() => setIsCitationsModalOpen(false)}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-muted text-foreground/80 transition-all outline-none hover:bg-muted/80 hover:text-foreground active:scale-95"
              >
                <X size={14} />
              </button>
            </div>

            <div className="pt-0 pb-4 sm:pb-5">
              <div className="px-4 sm:px-5">
                <div className="mb-3 h-px bg-border sm:mb-3" />
              </div>
              <div className="custom-scrollbar flex max-h-[60vh] flex-col gap-3 overflow-y-auto px-4 sm:px-5">
                {(getCitations() || []).map((cite: any, index: number) => (
                  <a
                    key={index}
                    href={cite.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:border-primary group flex items-center justify-between rounded-[14px] border border-border bg-muted/40 p-3.5 transition-all hover:bg-card hover:shadow-xs sm:p-4"
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="group-hover:text-primary text-[13.5px] font-bold text-foreground transition-colors sm:text-[14px]">
                        {cite.text}
                      </span>
                    </div>
                    <ExternalLink
                      className="group-hover:text-primary ml-3 h-4 w-4 shrink-0 text-muted-foreground transition-colors"
                      strokeWidth={2}
                    />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {isCivilDocGuideOpen && activeCivilDoc && (
        <CivilDocGuideOverlay
          isOpen={isCivilDocGuideOpen}
          onClose={() => setIsCivilDocGuideOpen(false)}
          doc={activeCivilDoc}
          status={
            (docGuideContext === "gathering" ? gatheringDocsStatus : civilDocsStatus)[
              activeCivilDoc.id
            ] || "not-started"
          }
          onMarkReviewed={() => handleMarkDocReviewed(activeCivilDoc.id)}
        />
      )}

      {isFinancialDocGuideOpen && activeFinancialDoc && (
        <FinancialDocGuideOverlay
          isOpen={isFinancialDocGuideOpen}
          onClose={() => setIsFinancialDocGuideOpen(false)}
          doc={activeFinancialDoc}
          status={financialDocsStatus[activeFinancialDoc.id] || "not-started"}
          onMarkReviewed={() => {
            const next = {
              ...financialDocsStatus,
              [activeFinancialDoc.id]: "reviewed",
            };
            actions.updateMetadata({ financialDocsStatus: next });
          }}
        />
      )}

      {selectedGuideId && inlineGuideData[selectedGuideId] && (
        <div
          className="animate-in slide-in-from-bottom-4 fixed inset-x-0 bottom-0 z-[30] flex flex-col bg-background duration-300 ease-out"
          style={{ top: journeyHeaderBottom }}
        >
          {/* Guide Body */}
          <div className="flex flex-1 flex-col items-center overflow-y-auto p-[48px_24px_40px]">
            <div className="flex w-full max-w-[680px] flex-col">
              <div className="text-primary mb-4 text-[11px] font-semibold tracking-widest uppercase">
                Step 2 · Gather Required Documents
              </div>
              <div className="mb-6 inline-flex w-fit items-center gap-[5px] rounded-full border border-border bg-primary/10 px-[12px] py-[4px]">
                <div
                  className={`h-[6px] w-[6px] shrink-0 rounded-full ${inlineGuideData[selectedGuideId].sourceType === "internal" ? "bg-muted-foreground" : "bg-primary"}`}
                />
                <span className="text-[11px] font-medium text-foreground/80">
                  {inlineGuideData[selectedGuideId].sourceType === "internal"
                    ? "Roadmap Module"
                    : `Rahvana Guide, ${inlineGuideData[selectedGuideId].title}`}
                </span>
              </div>
              <h2 className="mb-[6px] text-[clamp(22px,3.5vw,28px)] leading-[1.25] font-black text-foreground">
                {inlineGuideData[selectedGuideId].title}
              </h2>
              <p className="mb-[28px] text-[14px] leading-[1.6] text-muted-foreground">
                {inlineGuideData[selectedGuideId].sub}
              </p>

              {/* Sections */}
              <div className="flex w-full flex-col">
                {inlineGuideData[selectedGuideId].sections.map((section: any, idx: number) => (
                  <div
                    key={idx}
                    className="mb-[14px] rounded-[16px] border border-border bg-card p-[20px_22px]"
                  >
                    <div className="mb-[10px] text-[13px] font-semibold tracking-[0.05em] text-muted-foreground uppercase">
                      {section.title}
                    </div>
                    <SafeHtml className="guide-content" html={section.htmlContent} />
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="mt-[28px] mb-[40px] flex flex-col gap-[10px]">
                <button
                  onClick={async () => {
                    if (actions.updateDocumentStatus && selectedGuideId) {
                      await actions.updateDocumentStatus(selectedGuideId, "reviewed");
                      if (sId === "step_1_2") {
                        const docItems = currentStep.document_items || [];
                        const allReviewed = docItems.every((doc: any) => {
                          if (doc.id === selectedGuideId) return true;
                          return (
                            state.metadata?.docReviewStatus?.[doc.id] === "reviewed" ||
                            state.documentChecklist[doc.name]
                          );
                        });
                        if (allReviewed && !isCompleted) {
                          handleToggleComplete();
                        }
                      }
                    }
                    setSelectedGuideId(null);
                  }}
                  className="w-full rounded-[16px] border-none bg-emerald-700 p-[15px_24px] text-center text-[15px] font-bold text-white transition-all hover:-translate-y-px hover:bg-emerald-800"
                >
                  Mark as reviewed
                </button>
                <button
                  onClick={() => setSelectedGuideId(null)}
                  className="w-full rounded-[16px] border-[1.5px] border-border bg-transparent p-[14px_24px] text-center text-[14px] font-medium text-muted-foreground transition-all hover:border-foreground/50 hover:text-foreground"
                >
                  ← Back to document list
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Household Doc Guide Overlay */}
      {isHhDocGuideOpen && activeHhDoc && (
        <HouseholdDocGuideOverlay
          isOpen={isHhDocGuideOpen}
          onClose={() => setIsHhDocGuideOpen(false)}
          doc={activeHhDoc}
          status={hhDocsStatus[activeHhDoc.id]}
          guideContent={data.household_guide_content}
          onMarkReviewed={() => {
            const next = {
              ...hhDocsStatus,
              [activeHhDoc.id]: "reviewed",
            };
            setHhDocsStatus(next);
            actions.updateMetadata({ hhDocsStatus: next });
          }}
        />
      )}

      {isMedicalGuideOpen && medicalToolData?.type === "medical_exam_guide" && (
        <MedicalTutOverlay
          isOpen={isMedicalGuideOpen}
          onClose={() => setIsMedicalGuideOpen(false)}
          tutorial={medicalToolData.tutorial || []}
          index={medicalGuideIdx}
          setIndex={setMedicalGuideIdx}
        />
      )}

      {isInterviewDayTutOpen && currentStep?.tool_data?.type === "interview_day" && (
        <InterviewDayTutOverlay
          isOpen={isInterviewDayTutOpen}
          onClose={() => setIsInterviewDayTutOpen(false)}
          tutorial={(currentStep.tool_data as any).tutorial || []}
          index={interviewDayTutIdx}
          setIndex={setInterviewDayTutIdx}
        />
      )}

      {isCourierGuideOpen && courierToolData?.type === "courier_registration" && (
        <CourierTutOverlay
          isOpen={isCourierGuideOpen}
          onClose={() => setIsCourierGuideOpen(false)}
          tutorial={courierToolData.tutorial || []}
          index={courierGuideIdx}
          setIndex={setCourierGuideIdx}
        />
      )}

      {isApUpdateModalOpen && (currentStep?.tool_data as any)?.recorder && (
        <ApUpdateModal
          isOpen={isApUpdateModalOpen}
          onClose={() => setIsApUpdateModalOpen(false)}
          onSave={(entry: any) => handleSaveApUpdate(entry)}
          ceacOptions={(currentStep.tool_data as any).recorder.ceac_options}
        />
      )}

      {/* Tutorial Overlay */}
      {isTutorialOpen &&
        (() => {
          // If useCeacGuideData is true, prefer the CEAC tutorial_steps on the current step
          if (useCeacGuideData) {
            const tool = currentStep?.tool_data;
            const dynamicStepsRaw = tool?.tutorial_steps;

            let dynamicSteps: any[] | null = null;
            let commonSteps: any[] | null = null;
            let isDynamic = false;
            const effectivePath = tutorialPath || "household_member";

            if (dynamicStepsRaw) {
              if (Array.isArray(dynamicStepsRaw)) {
                dynamicSteps = dynamicStepsRaw;
                isDynamic = dynamicStepsRaw.length > 0;
              } else if (typeof dynamicStepsRaw === "object") {
                const rawSteps = dynamicStepsRaw as any;
                if (Array.isArray(rawSteps.common)) {
                  commonSteps = rawSteps.common;
                }
                const branchSteps = rawSteps[effectivePath];
                if (tutorialPath && Array.isArray(commonSteps) && Array.isArray(branchSteps)) {
                  dynamicSteps = [...commonSteps, ...branchSteps];
                } else if (Array.isArray(commonSteps) && !tutorialPath) {
                  dynamicSteps = commonSteps;
                } else {
                  dynamicSteps = branchSteps;
                }
                isDynamic = !!(dynamicSteps && dynamicSteps.length > 0);
              }
            }

            const steps =
              isDynamic && dynamicSteps
                ? dynamicSteps
                : tool?.type === "household_member"
                  ? data.household_tutorial_steps || []
                  : data.uscis_tutorial_steps || [];

            if (!Array.isArray(steps) || steps.length === 0) return null;

            const safeTutorialIdx = Math.min(Math.max(tutorialIdx, 0), steps.length - 1);
            const currentTutStep = steps[safeTutorialIdx];
            if (!currentTutStep) return null;
            const branchChoiceActive =
              !tutorialPath &&
              Array.isArray(commonSteps) &&
              safeTutorialIdx === commonSteps.length - 1;
            const dynamicTutStep = currentTutStep as any;
            const hideBrowserFrame = Boolean(dynamicTutStep.choiceOptions && !dynamicTutStep.media);

            return (
              <div className="animate-in slide-in-from-bottom-[18px] fixed inset-0 z-[120] flex flex-col bg-background duration-[0.28s] ease-in-out">
                {/* Tutorial Topbar */}
                <div className="flex h-[54px] shrink-0 items-center gap-3 border-b border-border bg-card px-3.5 sm:h-[72px] sm:gap-4 sm:px-6">
                  <button
                    onClick={() => {
                      setIsTutorialOpen(false);
                      setUseCeacGuideData(false);
                    }}
                    className="hover:bg-primary/30 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-none bg-muted text-foreground/80 transition-all sm:h-9 sm:w-9"
                  >
                    <X size={16} strokeWidth={2} />
                  </button>

                  <div className="bg-primary/30 h-[5px] flex-1 overflow-hidden rounded-[10px]">
                    <div
                      className="from-primary to-primary h-full rounded-[10px] bg-linear-to-r transition-all duration-[0.4s] ease-out"
                      style={{
                        width: `${((safeTutorialIdx + 1) / steps.length) * 100}%`,
                      }}
                    />
                  </div>

                  <div className="shrink-0 text-[12px] font-medium whitespace-nowrap text-muted-foreground">
                    {safeTutorialIdx + 1} / {steps.length}
                  </div>
                </div>

                {/* Tutorial Body */}
                <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto bg-background p-4 pt-5 sm:p-[48px_24px_40px]">
                  <div className="flex w-full max-w-[580px] flex-col">
                    <div
                      className={`mb-4 text-[11px] font-semibold tracking-widest uppercase ${isChapter1 ? "text-[var(--rv-ch1-accent)]" : "text-primary"}`}
                    >
                      {currentTutStep.label}
                    </div>
                    <h2
                      className={`mb-2 text-[clamp(20px,3.2vw,26px)] leading-[1.3] font-black ${isChapter1 ? "text-[var(--rv-ch1-accent)]" : "text-foreground"}`}
                    >
                      {currentTutStep.heading}
                    </h2>
                    <SafeHtml
                      className="mb-5 text-[14px] leading-[1.7] text-muted-foreground"
                      html={currentTutStep.instruction}
                    />

                    {branchChoiceActive && (currentTutStep as any).choiceOptions && (
                      <div className="mb-5">
                        <div className="mb-2 text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                          {(currentTutStep as any).vlabel ||
                            (currentTutStep as any).ss_label ||
                            (currentTutStep as any).screenTitle ||
                            "Choose route"}
                        </div>
                        <div className="grid grid-cols-1 gap-[12px] sm:grid-cols-2">
                          {(currentTutStep as any).choiceOptions.map((option: any) => {
                            const isHousehold = option.path === "household_member";
                            return (
                              <button
                                key={option.path}
                                type="button"
                                onClick={() => {
                                  setTutorialPath(option.path);
                                  setTutorialIdx(commonSteps?.length || 0);
                                }}
                                className={`group relative overflow-hidden text-left transition-all duration-200 ${
                                  isHousehold
                                    ? "choice-card choice-card--household"
                                    : "choice-card choice-card--joint"
                                }`}
                              >
                                <div className="flex flex-col">
                                  <div className="choice-title">{option.label}</div>
                                  <div className="choice-desc">
                                    {isHousehold
                                      ? "Use this when the person lives with the petitioner and their income will be counted as a household member."
                                      : "Use this when the person is a separate sponsor meeting the income requirement on their own."}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Screenshot Block — Media or Fallback UI with Browser Chrome */}
                    {!hideBrowserFrame && (
                      <div className="mb-5 w-full overflow-hidden rounded-[10px] border-[1.5px] border-border shadow-[0_2px_12px_rgba(12,27,51,0.06)]">
                        <div className="flex h-[34px] items-center gap-[7px] border-b border-border bg-muted/60 px-[14px]">
                          <div className="h-[10px] w-[10px] rounded-full bg-red-400" />
                          <div className="h-[10px] w-[10px] rounded-full bg-amber-400" />
                          <div className="h-[10px] w-[10px] rounded-full bg-emerald-400" />
                          <div className="ml-[10px] flex h-[20px] flex-1 items-center rounded-[5px] border border-border bg-card px-[10px]">
                            <span className="font-mono text-[10px] text-muted-foreground">
                              {currentTutStep.vlabel ||
                                (currentTutStep as any).ss_label ||
                                currentTutStep.heading}
                            </span>
                          </div>
                        </div>

                        {/* Content Area — Image or Mock UI */}
                        <div
                          className="relative w-full bg-muted/40"
                          style={{ aspectRatio: "4/3" }}
                        >
                          {currentTutStep.media && currentTutStep.media.type === "img" ? (
                            <ZoomableGuideImage
                              src={currentTutStep.media.src}
                              alt={currentTutStep.heading}
                              isStandardImg
                            />
                          ) : (
                            <div className="absolute inset-0 flex w-full flex-col items-center justify-center gap-[16px] overflow-hidden px-[24px] py-[28px]">
                              <span className="shrink-0 rounded-full border border-border bg-primary/10 px-[12px] py-[4px] text-[11px] font-semibold tracking-[0.07em] text-muted-foreground uppercase">
                                {currentTutStep.vlabel ||
                                  (currentTutStep as any).ss_label ||
                                  currentTutStep.heading}
                              </span>
                              <div className="text-center text-[18px] leading-snug font-semibold text-foreground">
                                {currentTutStep.heading}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Note Block */}
                    {currentTutStep.note && (
                      <div className="mb-5 rounded-[4px] border-l-4 border-emerald-600 bg-emerald-50 p-[12px_14px] dark:bg-emerald-950/30">
                        <div className="text-[12px] leading-[1.6] text-foreground/80">
                          {currentTutStep.note}
                        </div>
                      </div>
                    )}

                    {/* Tutorial Controls */}
                    <div className="flex items-center justify-center py-[20px]">
                      <div className="flex w-full items-center gap-[10px]">
                        {safeTutorialIdx > 0 && (
                          <button
                            onClick={() => setTutorialIdx(safeTutorialIdx - 1)}
                            className="cursor-pointer rounded-[10px] border-[1.5px] border-border bg-transparent p-[13px_22px] font-sans text-[14px] font-medium text-muted-foreground transition-all hover:border-foreground/50 hover:text-foreground"
                          >
                            ← Back
                          </button>
                        )}
                        {branchChoiceActive ? (
                          <button
                            onClick={() => setTutorialIdx(commonSteps?.length || 0)}
                            className="bg-primary hover:bg-primary/80 flex-1 cursor-pointer rounded-[10px] border-none p-[13px_22px] text-center font-sans text-[14px] font-semibold text-white transition-all hover:-translate-y-px active:translate-y-0"
                          >
                            Continue after choosing
                          </button>
                        ) : safeTutorialIdx < steps.length - 1 ? (
                          <button
                            onClick={() => setTutorialIdx(safeTutorialIdx + 1)}
                            className="bg-primary hover:bg-primary/80 flex-1 cursor-pointer rounded-[10px] border-none p-[13px_22px] text-center font-sans text-[14px] font-semibold text-white transition-all hover:-translate-y-px active:translate-y-0"
                          >
                            Next →
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              setIsTutorialOpen(false);
                              setUseCeacGuideData(false);
                            }}
                            className="flex-1 cursor-pointer rounded-[10px] border-none bg-emerald-700 p-[13px_22px] text-center font-sans text-[14px] font-semibold text-white transition-all hover:-translate-y-px hover:bg-emerald-800"
                          >
                            Done, return to step
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          }

          const tool = currentStep?.tool_data;
          const dynamicStepsRaw = tool?.tutorial_steps;

          let dynamicSteps: any[] | null = null;
          let isDynamic = false;
          const effectivePath = tutorialPath || "household_member";

          if (dynamicStepsRaw) {
            if (Array.isArray(dynamicStepsRaw)) {
              dynamicSteps = dynamicStepsRaw;
              isDynamic = dynamicStepsRaw.length > 0;
            } else if (typeof dynamicStepsRaw === "object") {
              dynamicSteps = (dynamicStepsRaw as any)[effectivePath];
              isDynamic = !!(dynamicSteps && dynamicSteps.length > 0);
            }
          }

          const steps =
            isDynamic && dynamicSteps
              ? dynamicSteps
              : tool?.type === "household_member"
                ? data.household_tutorial_steps || []
                : data.uscis_tutorial_steps || [];

          if (!Array.isArray(steps) || steps.length === 0) return null;

          const safeTutorialIdx = Math.min(Math.max(tutorialIdx, 0), steps.length - 1);
          const currentTutStep = steps[safeTutorialIdx];
          if (!currentTutStep) return null;

          return (
            <div className="animate-in slide-in-from-bottom-[18px] fixed inset-0 z-[120] flex flex-col bg-background duration-[0.28s] ease-in-out">
              {/* Tutorial Topbar */}
              <div className="flex h-[54px] shrink-0 items-center gap-3 border-b border-border bg-card px-3.5 sm:h-[72px] sm:gap-4 sm:px-6">
                <button
                  onClick={() => {
                    setIsTutorialOpen(false);
                    setTutorialPath(null);
                    setUseCeacGuideData(false);
                  }}
                  className="hover:bg-primary/30 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-none bg-muted text-foreground/80 transition-all sm:h-9 sm:w-9"
                >
                  <X size={16} strokeWidth={2} />
                </button>

                <div className="bg-primary/30 h-[5px] flex-1 overflow-hidden rounded-[10px]">
                  <div
                    className="from-primary to-primary h-full rounded-[10px] bg-linear-to-r transition-all duration-[0.4s] ease-out"
                    style={{
                      width: `${((safeTutorialIdx + 1) / steps.length) * 100}%`,
                    }}
                  />
                </div>

                <div className="shrink-0 text-[12px] font-medium whitespace-nowrap text-muted-foreground">
                  {safeTutorialIdx + 1} / {steps.length}
                </div>
              </div>

              {/* Tutorial Body */}
              <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto bg-background p-4 pt-5 sm:p-[48px_24px_40px]">
                <div className="flex w-full max-w-[580px] flex-col">
                  <div className="text-primary mb-4 text-[11px] font-semibold tracking-widest uppercase">
                    {isDynamic ? currentTutStep.label : (currentTutStep as TutorialStepV3).label}
                  </div>
                  <h2 className="mb-2 text-[clamp(20px,3.2vw,26px)] leading-[1.3] font-black text-foreground">
                    {currentTutStep.heading}
                  </h2>
                  <SafeHtml
                    className="mb-5 text-[14px] leading-[1.7] text-muted-foreground"
                    html={currentTutStep.instruction}
                  />

                  {/* Screenshot Block */}
                  {isDynamic ? (
                    /* Dynamic steps: browser chrome + structured visual */
                    <div className="mb-5 w-full overflow-hidden rounded-[10px] border-[1.5px] border-border shadow-[0_2px_12px_rgba(12,27,51,0.06)]">
                      {/* Browser Chrome Bar */}
                      <div className="flex h-[34px] items-center gap-[7px] border-b border-border bg-muted/60 px-[14px]">
                        <div className="h-[10px] w-[10px] rounded-full bg-red-400" />
                        <div className="h-[10px] w-[10px] rounded-full bg-amber-400" />
                        <div className="h-[10px] w-[10px] rounded-full bg-emerald-400" />
                        <div className="ml-[10px] flex h-[20px] flex-1 items-center rounded-[5px] border border-border bg-card px-[10px]">
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {(currentTutStep as TutorialStepData).url}
                          </span>
                        </div>
                      </div>

                      {/* Content Area — aspectRatio only, no minHeight */}
                      <div className="relative w-full bg-muted/40" style={{ aspectRatio: "4/3" }}>
                        {(currentTutStep as TutorialStepData).media?.src ? (
                          (currentTutStep as TutorialStepData).media?.type === "video" ? (
                            <TutorialVideo
                              key={(currentTutStep as TutorialStepData).media!.src}
                              src={(currentTutStep as TutorialStepData).media!.src!}
                              poster={(currentTutStep as TutorialStepData).videoMeta?.poster}
                              alt={(currentTutStep as TutorialStepData).screenTitle}
                            />
                          ) : (
                            <ZoomableGuideImage
                              key={(currentTutStep as TutorialStepData).media!.src || tutorialIdx}
                              src={(currentTutStep as TutorialStepData).media!.src!}
                              alt={(currentTutStep as TutorialStepData).screenTitle}
                              fill
                              sizes="(max-width: 640px) 95vw, (max-width: 1024px) 90vw, 580px"
                              quality={95}
                              priority={tutorialIdx === 0}
                            />
                          )
                        ) : (currentTutStep as TutorialStepData).video ? (
                          <TutorialVideo
                            src={(currentTutStep as TutorialStepData).video!}
                            poster={(currentTutStep as TutorialStepData).videoMeta?.poster}
                            alt={(currentTutStep as TutorialStepData).screenTitle}
                          />
                        ) : (currentTutStep as TutorialStepData).screenshot ? (
                          <ZoomableGuideImage
                            src={((currentTutStep as TutorialStepData).screenshot as string) || ""}
                            alt={(currentTutStep as TutorialStepData).screenTitle}
                            fill
                            sizes="(max-width: 640px) 95vw, (max-width: 1024px) 90vw, 580px"
                            quality={95}
                            priority={tutorialIdx === 0}
                          />
                        ) : (
                          /* Fallback placeholder — absolute to fill ratio box */
                          <div className="absolute inset-0 flex flex-col items-center justify-center gap-[16px] overflow-hidden px-[24px] py-[28px]">
                            <span className="shrink-0 rounded-full border border-border bg-primary/10 px-[12px] py-[4px] text-[11px] font-semibold tracking-[0.07em] text-muted-foreground uppercase">
                              {(currentTutStep as TutorialStepData).ss_label ||
                                (currentTutStep as TutorialStepData).screenTitle ||
                                (currentTutStep as TutorialStepData).ss_headline ||
                                currentTutStep.heading}
                            </span>

                            <div className="text-center text-[18px] leading-snug font-semibold text-foreground">
                              {(currentTutStep as TutorialStepData).ss_headline ||
                                (currentTutStep as TutorialStepData).screenTitle}
                            </div>

                            {((currentTutStep as TutorialStepData).ss_desc ||
                              (currentTutStep as TutorialStepData).screenDesc) && (
                              <div className="border-l-[3px] border-border bg-muted/50 py-[8px] pl-[12px] text-center text-[13px] leading-[1.55] text-muted-foreground">
                                {(currentTutStep as TutorialStepData).ss_desc ||
                                  (currentTutStep as TutorialStepData).screenDesc}
                              </div>
                            )}

                            {(currentTutStep as TutorialStepData).ss_highlight && (
                              <div className="text-primary rounded-[10px] border-[1.5px] border-[rgba(47,111,212,0.22)] bg-[rgba(47,111,212,0.12)] px-[16px] py-[12px] text-center text-[13px] font-semibold">
                                ✓ {(currentTutStep as TutorialStepData).ss_highlight}
                              </div>
                            )}

                            {(currentTutStep as TutorialStepData).fields &&
                              (currentTutStep as TutorialStepData).fields!.length > 0 && (
                                <div className="flex w-full max-w-[320px] flex-col gap-[8px]">
                                  {(currentTutStep as TutorialStepData).fields!.map((field, idx) =>
                                    field.type === "btn" ? (
                                      <div
                                        key={idx}
                                        className="w-full cursor-default rounded-[8px] border-none bg-primary px-[16px] py-[10px] text-center text-[13px] font-semibold text-primary-foreground opacity-90"
                                      >
                                        {field.label}
                                      </div>
                                    ) : (
                                      <div key={idx} className="flex flex-col gap-[4px]">
                                        {field.label && (
                                          <label className="text-[12px] font-medium text-foreground/80">
                                            {field.label}
                                          </label>
                                        )}
                                        <input
                                          type={field.isPassword ? "password" : "text"}
                                          placeholder={field.placeholder}
                                          disabled
                                          className="w-full rounded-[6px] border border-border bg-muted/50 px-[12px] py-[8px] text-[13px] text-muted-foreground"
                                        />
                                      </div>
                                    )
                                  )}
                                </div>
                              )}
                          </div>
                        )}
                      </div>

                      {/* Caption Bar */}
                      <div
                        className={`border-t p-[8px_14px_10px] text-[11px] leading-normal ${
                          (currentTutStep as TutorialStepData).caption_class === "success"
                            ? "border-emerald-300/70 bg-emerald-50 font-medium text-emerald-700 dark:border-emerald-800/50 dark:bg-emerald-950/30 dark:text-emerald-300"
                            : "border-border bg-card text-muted-foreground"
                        }`}
                      >
                        {(currentTutStep as TutorialStepData).caption}
                      </div>
                    </div>
                  ) : (
                    /* Static USCIS steps */
                    <div className="mb-5 flex w-full flex-col overflow-hidden rounded-[10px] border-[1.5px] border-border bg-muted/40">
                      {/* Browser Chrome Bar */}
                      <div className="flex h-[32px] items-center gap-[7px] border-b border-border bg-muted px-[14px]">
                        <div className="h-[10px] w-[10px] rounded-full bg-red-400" />
                        <div className="h-[10px] w-[10px] rounded-full bg-amber-400" />
                        <div className="h-[10px] w-[10px] rounded-full bg-emerald-400" />
                        <div className="ml-[8px] flex h-[18px] flex-1 items-center rounded-[4px] border border-border bg-card px-[10px]">
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {(currentTutStep as TutorialStepV3).url}
                          </span>
                        </div>
                      </div>

                      {/* Content Area — aspectRatio only, no minHeight */}
                      <div className="relative w-full bg-muted/40" style={{ aspectRatio: "4/3" }}>
                        {(currentTutStep as TutorialStepV3).media?.src ? (
                          (currentTutStep as TutorialStepV3).media?.type === "img" ? (
                            <ZoomableGuideImage
                              key={(currentTutStep as TutorialStepV3).media?.src}
                              src={(currentTutStep as TutorialStepV3).media?.src || ""}
                              alt={
                                (currentTutStep as TutorialStepV3).screenTitle || "Tutorial image"
                              }
                              fill
                              sizes="(max-width: 640px) 95vw, (max-width: 1024px) 90vw, 580px"
                              quality={95}
                              priority
                            />
                          ) : (
                            <TutorialVideo
                              key={(currentTutStep as TutorialStepV3).media?.src}
                              src={(currentTutStep as TutorialStepV3).media?.src || ""}
                              poster={(currentTutStep as TutorialStepV3).videoMeta?.poster}
                              alt={
                                (currentTutStep as TutorialStepV3).screenTitle || "Tutorial video"
                              }
                            />
                          )
                        ) : (
                          /* Fallback placeholder — absolute to fill ratio box */
                          <div className="absolute inset-0 flex flex-col items-center justify-center gap-[16px] overflow-hidden px-[24px] py-[12px]">
                            <div className="text-center text-[18px] leading-snug font-semibold text-foreground">
                              {(currentTutStep as TutorialStepV3).ss_headline ||
                                (currentTutStep as TutorialStepV3).screenTitle}
                            </div>

                            {((currentTutStep as TutorialStepV3).ss_desc ||
                              (currentTutStep as TutorialStepV3).screenDesc) && (
                              <div className="border-l-[3px] border-border bg-muted/50 py-[8px] pl-[12px] text-center text-[13px] leading-[1.55] text-muted-foreground">
                                {(currentTutStep as TutorialStepV3).ss_desc ||
                                  (currentTutStep as TutorialStepV3).screenDesc}
                              </div>
                            )}

                            {Array.isArray((currentTutStep as TutorialStepV3)?.fields) &&
                              ((currentTutStep as TutorialStepV3)?.fields?.length ?? 0) > 0 && (
                                <div className="flex w-full max-w-[320px] flex-col gap-[8px]">
                                  {((currentTutStep as TutorialStepV3)?.fields ?? []).map(
                                    (field, idx) =>
                                      field?.type === "btn" ? (
                                        <div
                                          key={idx}
                                          className="w-full cursor-default rounded-[8px] border-none bg-primary px-[22px] py-[10px] text-center text-[13px] font-semibold text-primary-foreground opacity-90"
                                        >
                                          {field.label}
                                        </div>
                                      ) : (
                                        <div key={idx} className="flex flex-col gap-[4px]">
                                          {field.label && (
                                            <label className="text-[12px] font-medium text-foreground/80">
                                              {field.label}
                                            </label>
                                          )}
                                          <input
                                            type={field.isPassword ? "password" : "text"}
                                            placeholder={field.placeholder}
                                            disabled
                                            className="w-full rounded-[6px] border border-border bg-muted/50 px-[12px] py-[8px] text-[13px] text-muted-foreground"
                                          />
                                        </div>
                                      )
                                  )}
                                </div>
                              )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Note Block */}
                  {((isDynamic && (currentTutStep as TutorialStepV3).note) ||
                    (!isDynamic && (currentTutStep as TutorialStepV3).note)) && (
                    <div className="mb-[22px] rounded-[10px] border border-amber-300/70 bg-amber-50 p-[12px_15px] dark:border-amber-800/50 dark:bg-amber-950/30">
                      <div className="text-[13px] leading-[1.55] text-amber-800 dark:text-amber-200">
                        {isDynamic ? (
                          (currentTutStep as TutorialStepV3).note
                        ) : (
                          <SafeHtml html={(currentTutStep as TutorialStepV3).note!} />
                        )}
                      </div>
                    </div>
                  )}

                  {/* Nav buttons */}
                  <div className="flex items-center gap-[10px] pb-2">
                    {safeTutorialIdx > 0 && (
                      <button
                        onClick={() => setTutorialIdx(safeTutorialIdx - 1)}
                        className="cursor-pointer rounded-[10px] border-[1.5px] border-border bg-transparent p-[13px_22px] font-sans text-[14px] font-medium text-muted-foreground transition-all hover:border-foreground/50 hover:text-foreground"
                      >
                        ← Back
                      </button>
                    )}
                    {safeTutorialIdx < steps.length - 1 ? (
                      <button
                        onClick={() => setTutorialIdx(safeTutorialIdx + 1)}
                        className="bg-primary hover:bg-primary/90 flex-1 cursor-pointer rounded-[10px] border-none p-[13px_22px] text-center font-sans text-[14px] font-semibold text-primary-foreground transition-all hover:-translate-y-px active:translate-y-0"
                      >
                        Next →
                      </button>
                    ) : (
                      <button
                        onClick={() => setIsTutorialOpen(false)}
                        className="flex-1 cursor-pointer rounded-[10px] border-none bg-emerald-700 p-[13px_22px] text-center font-sans text-[14px] font-semibold text-white transition-all hover:-translate-y-px hover:bg-emerald-800"
                      >
                        Done, return to step
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

      {/* Submission Guide Overlay (Step 8) */}
      <SubmissionTutorialOverlay
        isOpen={isSubmissionGuideOpen}
        onClose={() => setIsSubmissionGuideOpen(false)}
        currentIdx={submissionGuideIdx}
        steps={data.submission_tutorial_steps || []}
        onSetIdx={setSubmissionGuideIdx}
      />

      {/* Gathering Guide Overlay (Step 3.4) */}
      {isGatheringGuideOpen && selectedGatheringItem && (
        <div className="animate-in slide-in-from-bottom fixed inset-0 z-100 flex flex-col bg-background font-sans duration-260 ease-[cubic-bezier(0.4,0,0.2,1)]">
          {/* Guide Topbar */}
          <div className="flex shrink-0 items-center gap-[16px] border-b border-border bg-card px-2 py-[18px] sm:px-4 md:px-8">
            <button
              onClick={() => setIsGatheringGuideOpen(false)}
              className="group flex h-[36px] w-[36px] items-center justify-center rounded-full bg-muted transition-colors hover:bg-muted/80"
            >
              <X size={16} strokeWidth={2} className="text-foreground/80 group-hover:text-foreground" />
            </button>
            <div className="h-1.25 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className="from-primary to-primary/70 h-full rounded-full bg-linear-to-r"
                style={{ width: "100%" }}
              />
            </div>
          </div>

          {/* Guide Body */}
          <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-2 py-8 sm:px-4 sm:py-12 md:px-8">
            <div className="w-full max-w-[600px]">
              <div className="mb-[16px] text-[10px] font-semibold tracking-widest text-primary uppercase sm:text-[11px]">
                Step 4 · Original Documents Checklist
              </div>
              <h2 className="mb-[8px] text-[clamp(18px,4vw,26px)] leading-[1.25] break-words text-foreground sm:text-[clamp(20px,3vw,26px)]">
                {selectedGatheringItem.title}
              </h2>
              <p className="mb-[22px] text-[13px] leading-[1.6] break-words text-muted-foreground sm:text-[14px]">
                {selectedGatheringItem.sub}
              </p>

              {/* Document Sections */}
              <div className="mb-[24px] flex flex-col gap-[12px]">
                {selectedGatheringItem.sections.map((sec, i) => (
                  <div
                    key={i}
                    className="rounded-[16px] border border-border bg-card p-4 sm:p-[18px_20px]"
                  >
                    <div className="mb-[8px] text-[11px] font-[700] tracking-[0.06em] text-muted-foreground uppercase sm:text-[12px]">
                      {sec.t}
                    </div>
                    <SafeHtml
                      className="prose-sm text-[13px] leading-[1.7] break-words text-foreground/80 sm:text-[14px]"
                      html={sec.c}
                    />
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="mt-[24px] flex flex-col gap-[10px]">
                <button
                  onClick={() => {
                    const isRev = gatheringStatus[selectedGatheringItem.id] === "reviewed";
                    if (isRev) return;
                    const next = {
                      ...gatheringStatus,
                      [selectedGatheringItem.id]: "reviewed",
                    };
                    setGatheringStatus(next as any);
                    actions.updateMetadata({
                      gathering_status: JSON.stringify(next),
                    });
                    setIsGatheringGuideOpen(false);
                    showToast("Document marked as packed!", "success");
                  }}
                  disabled={gatheringStatus[selectedGatheringItem.id] === "reviewed"}
                  className="flex items-center justify-center gap-2 rounded-[16px] border-none bg-emerald-700 p-[14px_24px] text-[14px] font-semibold text-white transition-all hover:-translate-y-[1px] hover:bg-emerald-800 active:translate-y-0 disabled:transform-none disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground sm:text-[15px]"
                >
                  {gatheringStatus[selectedGatheringItem.id] === "reviewed" ? (
                    <>
                      <Check size={18} strokeWidth={2.5} /> Marked as packed
                    </>
                  ) : (
                    "Mark as packed"
                  )}
                </button>
                <button
                  onClick={() => setIsGatheringGuideOpen(false)}
                  className="flex items-center justify-center gap-2 rounded-[16px] border-[1.5px] border-border bg-transparent p-[13px_24px] text-[13px] font-[500] text-muted-foreground transition-all hover:border-foreground/50 hover:text-foreground sm:text-[14px]"
                >
                  <ChevronLeft size={16} /> Back to checklist
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Medical Exam Guide Overlay (Step 3.5) */}
      {isMedicalGuideOpen && currentStep?.tool_data?.type === "medical_exam_guide" && (
        <div className="animate-in slide-in-from-bottom fixed inset-0 z-200 flex flex-col bg-background font-sans duration-280">
          {/* Topbar */}
          <div className="flex shrink-0 items-center gap-[16px] border-b border-border bg-card p-[18px_24px]">
            <button
              onClick={() => setIsMedicalGuideOpen(false)}
              className="group flex h-[36px] w-[36px] items-center justify-center rounded-full bg-muted transition-colors hover:bg-muted/80"
            >
              <X size={16} strokeWidth={2} className="text-foreground/80 group-hover:text-foreground" />
            </button>
            <div className="h-1.25 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className="from-primary to-primary/70 h-full bg-linear-to-r transition-all duration-400"
                style={{
                  width: `${((medicalGuideIdx + 1) / (currentStep.tool_data as any).tutorial.length) * 100}%`,
                }}
              />
            </div>
            <div className="shrink-0 text-[12px] font-medium text-muted-foreground">
              {medicalGuideIdx + 1} / {(currentStep.tool_data as any).tutorial.length}
            </div>
          </div>

          {/* Body */}
          <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto p-[48px_24px_40px]">
            {(() => {
              const s = (currentStep.tool_data as any).tutorial[medicalGuideIdx];
              const isFirst = medicalGuideIdx === 0;
              const isLast = medicalGuideIdx === (currentStep.tool_data as any).tutorial.length - 1;

              return (
                <div className="flex w-full max-w-[580px] flex-col">
                  <div className="text-primary mb-[14px] text-[11px] font-bold tracking-widest uppercase">
                    Medical Exam Guide · {s.label}
                  </div>
                  <h2 className="mb-[8px] text-[clamp(20px,3.2vw,26px)] leading-[1.3] text-foreground">
                    {s.heading}
                  </h2>
                  <p className="mb-[22px] text-[14px] leading-[1.7] text-muted-foreground">
                    {s.instruction}
                  </p>

                  <div className="mb-[18px] w-full overflow-hidden rounded-xl border-[1.5px] border-border bg-card shadow-sm">
                    <div className="flex items-center gap-[6px] border-b border-border bg-muted/60 p-[10px_14px]">
                      <div className="h-[9px] w-[9px] rounded-full bg-red-400" />
                      <div className="h-[9px] w-[9px] rounded-full bg-amber-400" />
                      <div className="h-[9px] w-[9px] rounded-full bg-emerald-400" />
                      <div className="ml-auto text-[10px] font-bold tracking-[0.07em] text-muted-foreground uppercase">
                        {s.vlabel}
                      </div>
                    </div>
                    <SafeHtml className="medical-mock-visual p-[18px]" html={s.visual} />
                  </div>

                  {s.note && (
                    <div className="mb-[18px] flex gap-2.5 rounded-lg border border-amber-300/70 bg-amber-50 p-[11px_14px] dark:border-amber-800/50 dark:bg-amber-950/30">
                      <Info size={16} className="mt-[2px] shrink-0 text-amber-700 dark:text-amber-300" />
                      <span className="text-[13px] leading-[1.55] text-amber-800 dark:text-amber-200">{s.note}</span>
                    </div>
                  )}

                  <div className="flex gap-[10px]">
                    {!isFirst && (
                      <button
                        onClick={() => setMedicalGuideIdx(medicalGuideIdx - 1)}
                        className="flex items-center gap-2 rounded-lg border-[1.5px] border-border bg-card p-[12px_20px] text-[14px] font-medium text-foreground/80 transition-all hover:border-foreground/50"
                      >
                        <ChevronLeft size={16} /> Back
                      </button>
                    )}
                    <button
                      onClick={() => {
                        if (isLast) {
                          setIsMedicalGuideOpen(false);
                        } else {
                          setMedicalGuideIdx(medicalGuideIdx + 1);
                        }
                      }}
                      className={`flex flex-1 items-center justify-center gap-2 rounded-lg border-none p-[12px_20px] text-[14px] font-bold text-white transition-all ${
                        isLast
                          ? "bg-emerald-700 hover:bg-emerald-800"
                          : "bg-primary hover:bg-primary/90"
                      }`}
                    >
                      {isLast ? (
                        "Done, return to step"
                      ) : (
                        <>
                          Next <ArrowRight size={16} />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Multiple Document Upload Modal Integration */}
      {multipleUploadModalState.isOpen && (
        <MultipleDocumentUploadModal
          open={multipleUploadModalState.isOpen}
          onClose={() => setMultipleUploadModalState((prev) => ({ ...prev, isOpen: false }))}
          categoryId={multipleUploadModalState.categoryId}
          documentName={multipleUploadModalState.documentName}
          options={multipleUploadModalState.options}
          activeJourneyId={state.backendId || data.journey_type || null}
          onUploadComplete={async () => {
            if (activeUploadId && actions.updateDocumentStatus) {
              await actions.updateDocumentStatus(activeUploadId, "reviewed");
            }
            await reloadDocuments();
          }}
        />
      )}

      {uploadModalOpen && selectedDocumentDefId && getEffectiveDocDef(selectedDocumentDefId) && (
        <DocumentUploadModal
          open={uploadModalOpen}
          onClose={closeUploadModal}
          documentDef={getEffectiveDocDef(selectedDocumentDefId)!}
          activeJourneyId={state.backendId || data.journey_type || null}
          applicantId={uploadApplicantId}
          onUploadComplete={async () => {
            await reloadDocuments();

            if (activeUploadId && activeUploadType) {
              const currentHhStatus = (state.metadata.hhDocsStatus as any) || {};
              const currentFinStatus = (state.metadata.financialDocsStatus as any) || {};

              if (activeUploadType === "doc") {
                actions.updateDocumentStatus?.(activeUploadId, "reviewed");
              } else if (activeUploadType === "hh") {
                const nextHhStatus = {
                  ...currentHhStatus,
                  [activeUploadId]: "reviewed",
                };
                setHhDocsStatus(nextHhStatus);
                actions.updateMetadata({
                  hhDocsStatus: nextHhStatus,
                });
              } else if (activeUploadType === "financial") {
                actions.updateMetadata({
                  financialDocsStatus: {
                    ...currentFinStatus,
                    [activeUploadId]: "reviewed",
                  },
                });
              }
            }
          }}
        />
      )}
      <JourneyGuidePage
        guideUrl={guideOverlayUrl}
        onClose={() => setGuideOverlayUrl(null)}
        plan={plan}
      />
      <ToolPageOverlay
        toolHref={toolOverlayHref}
        onClose={() => setToolOverlayHref(null)}
        plan={plan}
        tier={state?.subscriptionTier ?? (state as any)?.subscription_tier}
        toolProps={{
          showHeader: true,
          showRequirements: true,
          journeyTier: state?.subscriptionTier ?? (state as any)?.subscription_tier,
          journeyContext: {
            journeySlug: data.journey_type
              ? `${data.journey_type.toLowerCase()}-journey`
              : "ir5-journey",
            journeyCategory: data.journey_type || "IR-5",
            candidateId: (state as any)?.candidateId || activeCandidateId || "candidate-1",
            backendId: (state as any)?.backendId || null,
            subscriptionTier: state?.subscriptionTier ?? (state as any)?.subscription_tier,
          },
        }}
      />
    </div>
  );
};

export default StepView;
