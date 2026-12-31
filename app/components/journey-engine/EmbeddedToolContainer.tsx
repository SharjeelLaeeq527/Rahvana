"use client";

import React, { Suspense } from "react";
import { MessageSquare, Wrench, Wand2, ChevronLeft, FileText, ArrowRight } from "lucide-react";
import { useJourneyEnvironment } from "@/app/context/JourneyEnvironmentContext";
import { useCandidate } from "@/app/context/CandidateContext";
import { usePlan, PlanContext } from "@/app/context/PlanContext";
import { useUserProfile } from "@/app/context/UserProfileContext";
import { useDocumentVaultStore } from "@/lib/document-vault/store";
import { PRINCIPAL_APPLICANT_ID } from "@/lib/journey/applicantHelpers";
import {
  isJourneyRequestLocked,
  isPccRequestLocked,
  isConsultationRequestLocked,
  pccExpiryDate,
  pccRenewalDate,
  type JourneyServiceRecord,
} from "@/lib/journey/toolModeGuards";
import { getEffectiveDocDef } from "@/app/components/journey-engine/StepView";
import { DocActionModal } from "./components/DocActionModal";
import { DocumentUploadModal } from "@/app/components/document-vault/DocumentUploadModal";
import { ToolSurfaceProvider } from "@/components/tools/layout";
import { SponsorshipCalculatorLayout } from "@/components/tools/SponsorshipCalculatorLayout";
import { Planner221gLayout } from "@/app/(tools)/(visa)/221g-action-planner/components/Planner221gLayout";
// Consultation is opened directly from the journey Services toolbox and must appear
// instantly as a full-screen overlay (no Suspense loading flash), so it is statically
// imported here rather than React.lazy — mirroring how the step-based Medical/PCC
// overlays mount their tools.
import BookConsultationTool from "@/components/tools/BookConsultationTool";
import { JOURNEY_CARD_PAD } from "@/app/components/journey-engine/viewSpacing";

// Lazy-load mode-aware tool components
const SponsorshipCalculatorTool = React.lazy(
  () => import("@/components/tools/SponsorshipCalculatorTool")
);
const PassportPhotoTool = React.lazy(() => import("@/components/tools/PassportPhotoTool"));
// const PassportOcrTool = React.lazy(() => import("@/components/tools/PassportOcrTool"));
const DocumentTranslationTool = React.lazy(
  () => import("@/components/tools/DocumentTranslationTool")
);
const PdfToolkitTool = React.lazy(() => import("@/components/tools/PdfToolkitTool"));
const SnapAndSignTool = React.lazy(() => import("@/components/tools/SnapAndSignTool"));
const DqStatusCheckTool = React.lazy(() => import("@/components/tools/DqStatusCheckTool"));
const CspaAgeCheckerTool = React.lazy(() => import("@/components/tools/CspaAgeCheckerTool"));
const I20DocumentVerificationTool = React.lazy(
  () => import("@/components/tools/I20DocumentVerificationTool")
);
const MedicalAppointmentTool = React.lazy(
  () => import("@/components/tools/MedicalAppointmentTool")
);
const PccFilingTool = React.lazy(() => import("@/components/tools/PccFilingTool"));
const InterviewPreparationPage = React.lazy(() =>
  import("@/app/(tools)/interview-prep/page").then((m) => ({ default: m.default }))
);
const Input221gTool = React.lazy(() =>
  import("./components/Input221gTool").then((m) => ({ default: m.Input221gTool }))
);
const Respond221gTool = React.lazy(() =>
  import("./components/Respond221gTool").then((m) => ({ default: m.Respond221gTool }))
);
const MultiStepForm = React.lazy(() =>
  import("@/app/components/forms/auto-visaform-filling/MultiStepForm").then((m) => ({
    default: m.MultiStepForm,
  }))
);
const VisaFormSelector = React.lazy(() => import("@/app/(tools)/(visa)/visa-forms/page"));
// const MedicalExamTool = React.lazy(() =>
//   import("./components/MedicalExamTool").then((m) => ({ default: m.MedicalExamTool }))
// );
// const PoliceClearanceTool = React.lazy(() =>
//   import("./components/PoliceClearanceTool").then((m) => ({ default: m.PoliceClearanceTool }))
// );
// const MedicalExamGuideTool = React.lazy(() =>
//   import("./components/MedicalExamGuideTool").then((m) => ({ default: m.MedicalExamGuideTool }))
// );
// const InterviewDayTool = React.lazy(() =>
//   import("./components/InterviewDayTool").then((m) => ({ default: m.InterviewDayTool }))
// );
// const PolioCertificateTool = React.lazy(() =>
//   import("./components/PolioCertificateTool").then((m) => ({ default: m.PolioCertificateTool }))
// );
// const DqRecordingTool = React.lazy(() =>
//   import("./components/DqRecordingTool").then((m) => ({ default: m.DqRecordingTool }))
// );

import { GuidePageOverlay } from "@/app/components/shared/GuidePageOverlay";
import { getOverlayPageRoute } from "@/lib/constants/journey-app-groups";
import { resolveCategorySlug } from "@/lib/interview-prep/journey-category-map";
import { CSPA_METADATA_KEY, cspaInputFromJourney } from "@/lib/tools/cspa/journeyPrefill";

interface EmbeddedToolContainerProps {
  toolKey: string;
  onClose?: () => void;
  data?: unknown;
  state?: unknown;
  actions?: unknown;
  journeyTier?: string;
  /** When the tool was launched from a specific roadmap step (e.g. the Medical/PCC
   *  module cards), completing the service should also tick that step off. Passed by
   *  RoadmapLayoutEngine when a step card launches a tool via the shared breadcrumb. */
  autoCompleteStepKey?: string | null;
  /** Opens another toolbox item in place of this one (the dashboard's launchTool).
   *  When set, the service skin shows a switcher between the four services; the
   *  target still goes through this container's plan gate. */
  onSwitchTool?: (toolKey: string) => void;
  /** F-4: applicant whose service request is being submitted (null for non-F-4 or case-scoped steps). */
  selectedApplicantId?: string | null;
}

function ToolSkeleton() {
  return (
    <div className={`flex w-full animate-pulse flex-col gap-6 p-8 ${JOURNEY_CARD_PAD}`}>
      <div className="h-8 w-64 rounded-lg bg-muted" />
      <div className="h-4 w-96 rounded bg-muted/60" />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="h-64 rounded-2xl bg-muted/60" />
        <div className="h-64 rounded-2xl bg-muted/60" />
      </div>
    </div>
  );
}

/**
 * Guides (and page-backed services) launched from the journey toolbox mount the
 * REAL guide page via GuidePageOverlay: no route change, and for a guide that
 * overlay is a full-screen shell with a single close button (no site header, no
 * journey nav, no wizard header). Closing it returns to the journey dashboard.
 */
function InlineJourneyGuidePage({
  toolKey,
  journeyTier,
  onClose,
}: {
  toolKey: string;
  journeyTier: string;
  onClose?: () => void;
}) {
  const route = getOverlayPageRoute(toolKey);
  const [isOpen, setIsOpen] = React.useState(true);

  const handleClose = React.useCallback(() => {
    setIsOpen(false);
    onClose?.();
  }, [onClose]);

  if (!route) return null;

  return (
    <GuidePageOverlay guideUrl={isOpen ? route : null} onClose={handleClose} tier={journeyTier} />
  );
}

/** Toolbox keys whose tool renders the shared ToolLayout (components/tools/layout). */
const TOOL_LAYOUT_KEYS = new Set([
  "interview_prep",
  "action_221g",
  "sponsorship_calculator",
  "passport_photo",
  "pdf_toolkit",
  "snap_and_sign",
  "dq_status_check",
  "cspa_checker",
  "visa_forms",
]);

function Journey221gEmbeddedTool({
  state,
  actions,
  journeyContext,
}: {
  state: any;
  actions: any;
  journeyContext: any;
}) {
  const hasSavedSelections = Boolean(state?.metadata?.twentyTwoOneGSelections);
  const [isEditing, setIsEditing] = React.useState(!hasSavedSelections);

  const plan = usePlan();
  const {
    openUploadModal,
    uploadModalOpen,
    closeUploadModal,
    selectedDocumentDefId,
    reloadDocuments,
  } = useDocumentVaultStore();

  const [activeUploadId, setActiveUploadId] = React.useState<string | null>(null);
  const [activeUploadType, setActiveUploadType] = React.useState<"doc" | "hh" | "financial" | null>(
    null
  );
  const [upgradeModalFeature, setUpgradeModalFeature] = React.useState<string | null>(null);

  const [docActionModal, setDocActionModal] = React.useState<{
    isOpen: boolean;
    doc: any | null;
    title?: string;
    subtitle?: string;
    onReadGuide?: () => void;
    onUpload?: () => void;
  }>({
    isOpen: false,
    doc: null,
  });

  return (
    <Planner221gLayout>
      {isEditing || !hasSavedSelections ? (
        <div>
          <div className="mb-4">
            <h3 className="text-lg font-bold text-foreground">
              221(g) Refusal Worksheet
            </h3>
            <p className="text-xs text-muted-foreground">
              Select the refusal reasons marked on your 221(g) slip to generate your custom action
              plan and document checklist.
            </p>
          </div>
          <Input221gTool
            tool={{ type: "input_221g" }}
            state={state || {}}
            actions={{
              ...actions,
              updateMetadata: (updates: any) => {
                actions?.updateMetadata?.(updates);
                setIsEditing(false);
              },
            }}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between rounded-xl border border-[var(--tool-accent)]/25 bg-[var(--tool-accent-tint)] p-4">
            <div>
              <span className="text-xs font-bold text-[var(--tool-accent-dark)]">
                Action Plan generated for your logged 221(g) requirements
              </span>
            </div>
            <button
              onClick={() => setIsEditing(true)}
              className="text-xs font-bold text-[var(--tool-accent)] hover:underline"
            >
              Edit 221(g) Selections
            </button>
          </div>
          <div>
            <Respond221gTool
              tool={{ type: "respond_221g" }}
              state={state || {}}
              actions={actions || {}}
              setDocActionModal={setDocActionModal}
              openUploadModal={openUploadModal}
              setActiveUploadId={setActiveUploadId}
              setActiveUploadType={setActiveUploadType}
            />
          </div>
        </div>
      )}

      {/* DocActionModal integration for checklist item clicks */}
      {docActionModal.isOpen && (
        <DocActionModal
          isOpen={docActionModal.isOpen}
          onClose={() => setDocActionModal({ ...docActionModal, isOpen: false })}
          docActionModal={docActionModal}
          setDocActionModal={setDocActionModal}
          plan={plan}
          docActionUpgradeFeature={upgradeModalFeature}
          setDocActionUpgradeFeature={setUpgradeModalFeature}
          sId="step_3_12"
        />
      )}

      {/* DocumentUploadModal integration */}
      {uploadModalOpen && selectedDocumentDefId && getEffectiveDocDef(selectedDocumentDefId) && (
        <DocumentUploadModal
          open={uploadModalOpen}
          onClose={closeUploadModal}
          documentDef={getEffectiveDocDef(selectedDocumentDefId)!}
          activeJourneyId={state?.backendId || journeyContext?.journeyId || null}
          onUploadComplete={async () => {
            await reloadDocuments();
            if (activeUploadId && actions?.updateDocumentStatus) {
              await actions.updateDocumentStatus(activeUploadId, "reviewed");
            }
          }}
        />
      )}
    </Planner221gLayout>
  );
}

function JourneyVisaFormsEmbeddedTool({
  journeyContext,
  effectiveJourneyTier,
  initialFormCode,
  journeyMetadata,
  onClose,
}: {
  journeyContext: any;
  effectiveJourneyTier: string;
  initialFormCode?: string;
  /** The journey's case data, used to suggest answers the user already gave the journey. */
  journeyMetadata?: Record<string, unknown> | null;
  onClose?: () => void;
}) {
  const [activeFormCode, setActiveFormCode] = React.useState<string | null>(
    initialFormCode || null
  );

  // When no specific form is active, render the exact same form selector used in standalone!
  if (!activeFormCode) {
    return (
      <div className="w-full">
        <VisaFormSelector
          mode="journey"
          journeyContext={journeyContext}
          journeyTier={effectiveJourneyTier}
          onSelectForm={(formCode) => setActiveFormCode(formCode)}
          showHeader={true}
        />
      </div>
    );
  }

  // ── Form editor: MultiStepForm ───────────────────────────────────────────────
  return (
    <div className="w-full">
      <MultiStepForm
        key={`${activeFormCode}_${journeyContext?.candidateId || "candidate-1"}`}
        formCode={activeFormCode}
        mode="journey"
        journeyContext={{
          ...journeyContext,
          // Ensure subscriptionTier is always explicitly set so MultiStepForm
          // never falls back to the account-level plan.tier.
          subscriptionTier: effectiveJourneyTier,
        }}
        journeyTier={effectiveJourneyTier}
        journeyPrefill={
          activeFormCode === "i130"
            ? getI130JourneyPrefill(journeyContext?.journeyCategory, journeyMetadata)
            : null
        }
        isEmbedded={true}
        showHeader={false}
        onClose={onClose}
      />
    </div>
  );
}

import { UpgradeModal } from "@/app/components/entitlements/UpgradeModal";
import { getI130JourneyPrefill } from "@/lib/forms/i130JourneyPrefill";
import { useJourneyPlan } from "@/app/context/useJourneyPlan";
import { TOOL_FEATURE_MAP } from "@/lib/constants/journey-app-groups";
import {
  SERVICE_TOOL_KEYS,
  ServiceSwitcherContext,
  type ServiceSwitcherValue,
} from "@/components/tools/service-skin/ServiceSwitcherContext";
import { useJourneyServiceStatus } from "@/lib/journey/useJourneyServiceStatus";
import { Lock } from "lucide-react";

function LockedToolGate({
  featureKey,
  targetTier,
  lockHint,
  ctaText,
  toolTitle,
}: {
  featureKey: string;
  targetTier: string | null;
  lockHint: string;
  ctaText: string | null;
  toolTitle?: string;
}) {
  const [showUpgrade, setShowUpgrade] = React.useState(false);
  const tierIconClass = targetTier ? `plan-icon--${targetTier}` : "plan-icon--premium";

  return (
    <>
      {showUpgrade && <UpgradeModal feature={featureKey} onClose={() => setShowUpgrade(false)} />}
      <div className="flex w-full flex-col items-center justify-center rounded-3xl border border-border bg-card p-8 text-center shadow-xs sm:p-12">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400">
          <Lock className="h-8 w-8" />
        </div>

        {targetTier && (
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-500/20 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
            <span className={`plan-icon ${tierIconClass} scale-110`} aria-hidden="true" />
            <span className="uppercase">{targetTier} Plan Required</span>
          </div>
        )}

        <h3 className="text-xl font-bold text-foreground sm:text-2xl">
          {toolTitle || "Tool"} is locked on your current plan
        </h3>

        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          {lockHint ||
            "Upgrade your journey plan to unlock full access to this tool, official guides, and verified candidate auto-saving."}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => setShowUpgrade(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-md transition-all hover:bg-primary/90 hover:shadow-lg active:scale-98"
          >
            <span>{ctaText || "Upgrade Plan"}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </>
  );
}

export function EmbeddedToolContainer({
  toolKey,
  state,
  actions,
  journeyTier = "free",
  data,
  onClose,
  autoCompleteStepKey,
  onSwitchTool,
  selectedApplicantId,
}: EmbeddedToolContainerProps) {
  const { journeySlug, candidateId } = useJourneyEnvironment();
  const { activeCandidate, activeJourneyKey, activeApplicants } = useCandidate();
  const { profile } = useUserProfile();

  const resolvedState = state as
    | {
        backendId?: string;
        candidateId?: string;
        subscriptionTier?: string;
        subscription_tier?: string;
        metadata?: any;
      }
    | undefined;

  const accountPlan = usePlan();
  const rawCandidateTier = activeCandidate?.tier;
  const rawStateTier = resolvedState?.subscriptionTier ?? resolvedState?.subscription_tier;
  // plan.journeyTiers is keyed by journey_type: look it up by the active candidate's
  // journey key (category slot), not by candidate id / row id (those never matched).
  const tierKey = (activeJourneyKey || "").toLowerCase();
  const journeyTiersTier =
    accountPlan?.journeyTiers?.[tierKey] ||
    accountPlan?.journeyTiers?.[tierKey.replace(/[^a-z0-9]/g, "")];

  const effectiveJourneyTier =
    rawStateTier && rawStateTier !== "free"
      ? rawStateTier
      : rawCandidateTier && rawCandidateTier !== "free"
        ? rawCandidateTier
        : journeyTiersTier && journeyTiersTier !== "free"
          ? journeyTiersTier
          : journeyTier && journeyTier !== "free"
            ? journeyTier
            : (rawStateTier ?? rawCandidateTier ?? journeyTiersTier ?? journeyTier ?? "free");

  const plan = useJourneyPlan({
    ...resolvedState,
    subscriptionTier: effectiveJourneyTier,
    subscription_tier: effectiveJourneyTier,
  });
  const featureKey = TOOL_FEATURE_MAP[toolKey];
  const isToolLocked = featureKey ? plan.isLocked(featureKey) : false;

  const journeyCategoryRaw = (data as { journey_type?: string })?.journey_type;
  // Normalize to match the StepView overlays (e.g. "IR-5"/"IR5" → token "IR5" →
  // category "IR-5", slug "ir5-journey"). A mismatch here would make the journey-
  // scoped request query return nothing, so the service card wouldn't render.
  const journeyTypeToken = String(journeyCategoryRaw || "IR5")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  const journeyCategory = journeyTypeToken.startsWith("IR")
    ? `IR-${journeyTypeToken.slice(2)}`
    : journeyTypeToken === "F4"
      ? "F-4"
      : journeyCategoryRaw || "IR-5";
  const resolvedSlug = journeyCategoryRaw
    ? `${journeyTypeToken.toLowerCase()}-journey`
    : journeySlug || "ir5-journey";

  const resolvedCandidateId =
    (state as any)?.candidateId ||
    resolvedState?.candidateId ||
    candidateId ||
    activeCandidate?.id ||
    "candidate-1";

  const resolvedBackendId = (state as any)?.backendId || resolvedState?.backendId || null;

  // F-4: Medical / PCC requests belong to one applicant. Opened from a per-applicant
  // step this is the person picked there; opened from the toolbox it is the principal,
  // the same default the tools submit with. The lock, the request list and the saved
  // record all use this one id.
  const serviceApplicantId: string | null =
    journeyCategory === "F-4" ? selectedApplicantId || PRINCIPAL_APPLICANT_ID : null;
  const applicantServiceData = serviceApplicantId
    ? ((resolvedState?.metadata?.applicants?.[serviceApplicantId] as
        | Record<string, unknown>
        | undefined) ?? {})
    : null;
  const serviceMetadata: Record<string, unknown> | undefined =
    applicantServiceData ?? resolvedState?.metadata;
  const typedActions = actions as
    | {
        updateMetadata?: (updates: Record<string, unknown>) => void;
        updateApplicantData?: (id: string, patch: Record<string, unknown>) => Promise<void>;
        setApplicantStepStatus?: (stepKey: string, id: string, status: "done") => Promise<void>;
        toggleComplete?: (id: string) => void;
      }
    | undefined;
  const updateServiceMetadata = serviceApplicantId
    ? typedActions?.updateApplicantData
      ? (patch: Record<string, unknown>) => {
          void typedActions.updateApplicantData!(serviceApplicantId, patch).catch(() => {});
        }
      : undefined
    : typedActions?.updateMetadata;

  const journeyContext = {
    journeySlug: resolvedSlug,
    journeyCategory,
    journeyId: resolvedBackendId || resolvedSlug || "journey",
    candidateId: resolvedCandidateId,
    backendId: resolvedBackendId,
    subscriptionTier: effectiveJourneyTier,
  };

  // Journey-scoped service requests → surfaced as My-Resources-style cards on the
  // embedded Medical/PCC intro screens, and used to lock re-booking while a request
  // is still active (only fetched when one of those tools is open).
  const isMedicalTool = toolKey === "medical_appointment";
  const isPccTool = toolKey === "police_verification";
  const isConsultationTool = toolKey === "expert_consultation";
  const isServiceTool = isMedicalTool || isPccTool || isConsultationTool;

  const serviceStatus = useJourneyServiceStatus({
    journeySlug: resolvedSlug,
    candidateId: resolvedCandidateId,
    applicantId: serviceApplicantId ?? undefined,
    medicalMetadata: (serviceMetadata?.medicalBooking as JourneyServiceRecord) ?? null,
    pccMetadata: (serviceMetadata?.pccFiling as JourneyServiceRecord) ?? null,
    consultationMetadata: resolvedState?.metadata?.consultationBooking as
      JourneyServiceRecord | null | undefined,
    updateMetadata: updateServiceMetadata,
    enabled: isServiceTool,
  });

  // Medical: locked until the scheduled appointment date passes. PCC: locked while
  // in progress, then for the 4-month renewal margin after receipt (a two-month buffer
  // inside the certificate's true 6-month validity).
  // The tool intro uses `loading` to render a neutral "Checking…" placeholder,
  // then swaps to either the amber lock banner (locked=true) or the CTA (locked=false).
  const serviceLoading = serviceStatus.loading;
  const medicalLocked = isJourneyRequestLocked(serviceStatus.medicalRecord);
  const pccLocked = isPccRequestLocked(serviceStatus.pccRecord);
  const pccValidUntil = pccExpiryDate(serviceStatus.pccRecord);
  const pccRenewal = pccRenewalDate(serviceStatus.pccRecord);

  const consultationLocked = isConsultationRequestLocked(serviceStatus.consultationRecord);
  const consultationLockHint = serviceStatus.consultationRecord?.referenceDate
    ? `A consultation is already scheduled for ${serviceStatus.consultationRecord.referenceDate}. You can book another once it takes place.`
    : "You already have an active consultation. You can book another once its session takes place.";

  const medicalLockHint = serviceStatus.medicalRecord?.referenceDate
    ? `An appointment is already scheduled for ${serviceStatus.medicalRecord.referenceDate}. You can book another once that date has passed.`
    : "You already have an active medical appointment. You can book another once its appointment date passes.";

  const pccLockHint =
    serviceStatus.pccRecord?.status === "received"
      ? `Your certificate is valid until ${pccValidUntil ?? "its expiry"}. You can file your next request${pccRenewal ? ` from ${pccRenewal}` : ""} — we open renewals two months early so there is no gap.`
      : "Your PCC application is still in progress. You can file another once you receive it and the lock period ends.";

  // Persist the newly-created request to journey metadata, then refresh the card list.
  const saveServiceRecord = (
    key: "medicalBooking" | "pccFiling" | "consultationBooking",
    record: unknown
  ) => {
    const isApplicantRecord = !!serviceApplicantId && key !== "consultationBooking";
    if (isApplicantRecord && typedActions?.updateApplicantData) {
      void typedActions.updateApplicantData(serviceApplicantId!, { [key]: record }).catch(() => {});
    } else {
      typedActions?.updateMetadata?.({ [key]: record });
    }
    // F-4 per-applicant step: mark only this person done. Toggling the parent step
    // would complete it for every applicant.
    if (autoCompleteStepKey && isApplicantRecord && typedActions?.setApplicantStepStatus) {
      void typedActions
        .setApplicantStepStatus(autoCompleteStepKey, serviceApplicantId!, "done")
        .catch(() => {});
    } else if (autoCompleteStepKey) {
      // When launched from a roadmap step, mark that step complete on successful save.
      // Guard against re-toggling an already-complete step off (toggleComplete is a toggle).
      const alreadyComplete = (
        state as { completedSteps?: Set<string> } | undefined
      )?.completedSteps?.has?.(autoCompleteStepKey);
      if (!alreadyComplete) {
        (actions as { toggleComplete?: (id: string) => void })?.toggleComplete?.(
          autoCompleteStepKey
        );
      }
    }
    serviceStatus.refetch();
    onClose?.();
  };

  const renderToolComponent = () => {
    if (isToolLocked && featureKey) {
      const targetTier = plan.entitlement(featureKey)?.upgradeTarget || null;
      const lockHint = plan.lockHint(featureKey);
      const ctaText = plan.upgradeCTA(featureKey);
      const toolTitle = toolKey.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

      return (
        <LockedToolGate
          featureKey={featureKey}
          targetTier={targetTier}
          lockHint={lockHint}
          ctaText={ctaText}
          toolTitle={toolTitle}
        />
      );
    }

    switch (toolKey) {
      case "sponsorship_calculator": {
        const draft = resolvedState?.metadata?.sponsorshipDraft;
        const savedResult = resolvedState?.metadata?.sponsorshipResult;
        const sponsorState =
          draft?.data?.state ||
          savedResult?.raw?.state ||
          (profile as { sponsor?: { address?: { state?: string } } } | null)?.sponsor?.address
            ?.state ||
          "";
        const savedRaw = (draft?.data || savedResult?.raw || {}) as Record<string, unknown>;
        const activeF4Derivatives =
          journeyTypeToken === "F4"
            ? (activeApplicants || []).filter(
                (a) => !a.removed && a.status === "active" && a.relation !== "Principal"
              )
            : [];
        const f4Prefill =
          journeyTypeToken === "F4"
            ? {
                currentSponsoredApplicant:
                  savedRaw.currentSponsoredApplicant ?? true,
                currentSponsoredSpouse:
                  savedRaw.currentSponsoredSpouse ??
                  activeF4Derivatives.some((a) => a.relation === "Spouse"),
                currentSponsoredChildren:
                  savedRaw.currentSponsoredChildren ??
                  activeF4Derivatives.filter((a) => a.relation === "Child").length,
              }
            : {};
        return (
          <SponsorshipCalculatorLayout>
            <SponsorshipCalculatorTool
              isOpen={true}
              onClose={onClose ?? (() => {})}
              embedded
              mode="journey"
              journeyContext={journeyContext}
              journeyTier={effectiveJourneyTier}
              initialData={{
                ...f4Prefill,
                ...savedRaw,
                state: sponsorState,
              }}
              initialStep={draft?.stepIdx ?? (savedResult ? 10 : 0)}
              lockState={Boolean(sponsorState)}
              onProgressChange={(d) => {
                (
                  actions as { updateMetadata?: (u: Record<string, unknown>) => void }
                )?.updateMetadata?.({ sponsorshipDraft: d });
              }}
              onSave={(result) => {
                (
                  actions as { updateMetadata?: (u: Record<string, unknown>) => void }
                )?.updateMetadata?.({ sponsorshipResult: result, sponsorshipDraft: null });
                // Auto-complete the originating step when launched from one.
                if (autoCompleteStepKey) {
                  const alreadyComplete = (
                    state as { completedSteps?: Set<string> } | undefined
                  )?.completedSteps?.has?.(autoCompleteStepKey);
                  if (!alreadyComplete) {
                    (actions as { toggleComplete?: (id: string) => void })?.toggleComplete?.(
                      autoCompleteStepKey
                    );
                  }
                }
                onClose?.();
              }}
            />
          </SponsorshipCalculatorLayout>
        );
      }

      case "passport_photo":
        return (
          <PassportPhotoTool
            showRequirements={true}
            mode="journey"
            journeyContext={journeyContext}
            journeyTier={effectiveJourneyTier}
          />
        );

      case "i20_verification":
        return (
          <I20DocumentVerificationTool
            mode="journey"
            journeyContext={journeyContext}
            journeyTier={effectiveJourneyTier}
            showHeader={false}
          />
        );

      case "doc_translation":
        return (
          <DocumentTranslationTool
            showHeader={false}
            showRequirements={true}
            showRequestsLink={false}
            mode="journey"
            journeyContext={journeyContext}
            journeyTier={effectiveJourneyTier}
          />
        );

      case "medical_appointment":
        return (
          <MedicalAppointmentTool
            isOpen={true}
            onClose={onClose}
            embedded
            mode="journey"
            journeyContext={{
              ...journeyContext,
              ...(serviceApplicantId ? { selectedApplicantId: serviceApplicantId } : {}),
            }}
            journeyTier={effectiveJourneyTier}
            existingRequests={serviceStatus.medicalRows}
            statusLoading={serviceLoading}
            locked={medicalLocked}
            lockHint={medicalLockHint}
            initialData={(serviceMetadata?.medicalBooking as Record<string, unknown>) || {}}
            onSave={(record) => saveServiceRecord("medicalBooking", record)}
          />
        );

      case "police_verification":
        return (
          <PccFilingTool
            isOpen={true}
            onClose={onClose}
            embedded
            mode="journey"
            journeyContext={{
              ...journeyContext,
              ...(serviceApplicantId ? { selectedApplicantId: serviceApplicantId } : {}),
            }}
            journeyTier={effectiveJourneyTier}
            existingRequests={serviceStatus.pccRows}
            statusLoading={serviceLoading}
            locked={pccLocked}
            lockHint={pccLockHint}
            initialData={(serviceMetadata?.pccFiling as Record<string, unknown>) || {}}
            onSave={(record) => saveServiceRecord("pccFiling", record)}
          />
        );

      case "interview_prep": {
        const interviewCategorySlug =
          (data as any)?.categorySlug ||
          (data as any)?.category_slug ||
          resolveCategorySlug(journeyCategory) ||
          "ir-1-spouse";
        return (
          <PlanContext.Provider value={plan}>
            <div className="w-full">
              <InterviewPreparationPage
                isEmbedded={true}
                journeyId={journeyContext.journeyId || journeyContext.backendId || null}
                journeyCategory={journeyCategory}
                categorySlug={interviewCategorySlug}
                journeyTier={effectiveJourneyTier}
              />
            </div>
          </PlanContext.Provider>
        );
      }

      case "action_221g":
        return (
          <Journey221gEmbeddedTool
            state={state}
            actions={actions}
            journeyContext={journeyContext}
          />
        );

      // case "medical_appointment":
      //   return (

      //   );

      case "pcc_guide":
      case "polio_vaccination_guide":
      case "passport_guide":
      case "cnic_guide":
      case "birth_certificate_guide":
      case "frc_guide":
      case "marriage_guide":
      case "step_parent_guide":
      case "adoptive_parent_guide":
        return (
          <InlineJourneyGuidePage
            toolKey={toolKey}
            journeyTier={effectiveJourneyTier}
            onClose={onClose}
          />
        );

      case "expert_consultation":
        return (
          <BookConsultationTool
            isOpen={true}
            onClose={onClose}
            embedded
            mode="journey"
            journeyContext={journeyContext}
            journeyTier={effectiveJourneyTier}
            existingRequests={serviceStatus.consultationRows}
            statusLoading={serviceLoading}
            locked={consultationLocked}
            lockHint={consultationLockHint}
            initialData={
              (resolvedState?.metadata?.consultationBooking as Record<string, unknown>) || {}
            }
            onSave={(record) => saveServiceRecord("consultationBooking", record)}
          />
        );

      case "pdf_toolkit":
        return (
          <PdfToolkitTool
            mode="journey"
            journeyContext={journeyContext}
            journeyTier={effectiveJourneyTier}
          />
        );

      case "snap_and_sign":
        return (
          <SnapAndSignTool
            showTips={true}
            mode="journey"
            journeyContext={journeyContext}
            journeyTier={effectiveJourneyTier}
          />
        );

      case "dq_status_check":
        return (
          <DqStatusCheckTool
            mode="journey"
            journeyContext={journeyContext}
            journeyTier={effectiveJourneyTier}
          />
        );

      case "cspa_checker": {
        // Free tool. Pre-fill reads only THIS journey (its saved check, the eligibility quest
        // answers) and the active candidate's date of birth when that candidate is the child.
        const childDob =
          activeCandidate?.relation === "Child" ? activeCandidate.dateOfBirth : undefined;
        return (
          <CspaAgeCheckerTool
            mode="journey"
            journeyContext={journeyContext}
            journeyTier={effectiveJourneyTier}
            initialInput={cspaInputFromJourney(resolvedState?.metadata, childDob)}
            // A journey that already saved a check opens on the checker, not the intro.
            skipIntro={!!resolvedState?.metadata?.[CSPA_METADATA_KEY]}
            onSave={(record) => {
              (
                actions as { updateMetadata?: (u: Record<string, unknown>) => void }
              )?.updateMetadata?.({ [CSPA_METADATA_KEY]: record });
            }}
          />
        );
      }

      case "visa_forms":
        return (
          <JourneyVisaFormsEmbeddedTool
            journeyContext={journeyContext}
            effectiveJourneyTier={effectiveJourneyTier}
            initialFormCode={(data as any)?.formCode || (data as any)?.form_id}
            journeyMetadata={resolvedState?.metadata ?? null}
            onClose={onClose}
          />
        );

      default:
        return (
          <div className="rounded-2xl border border-teal-500/20 bg-teal-50/50 p-8 text-center dark:bg-teal-950/20">
            <Wrench className="mx-auto mb-3 h-10 w-10 text-primary" />
            <h3 className="text-lg font-bold text-foreground">Journey Tool</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              This tool is active in your journey environment and saves progress automatically.
            </p>
          </div>
        );
    }
  };

  // Service switcher (Consultation / Medical / Police / Translation). Switching re-launches
  // through the dashboard, so the target is gated by this same container (LockedToolGate).
  const isSkinnedService =
    Object.values(SERVICE_TOOL_KEYS).includes(toolKey) || toolKey === "document_translation";
  const serviceSwitcher: ServiceSwitcherValue | null =
    onSwitchTool && isSkinnedService
      ? {
          select: (service) => onSwitchTool(SERVICE_TOOL_KEYS[service]),
          isLocked: (service) => {
            const key = TOOL_FEATURE_MAP[SERVICE_TOOL_KEYS[service]];
            return key ? plan.isLocked(key) : false;
          },
        }
      : null;

  const isDocTranslation = toolKey === "doc_translation" || toolKey === "document_translation";
  // Tools on the shared ToolLayout draw their own band and bench edge to edge, exactly as on
  // their standalone page, so the container adds no padding around them.
  const isFullBleedTool = toolKey === "visa_forms" || TOOL_LAYOUT_KEYS.has(toolKey);

  return (
    <div
      className={`animate-in fade-in w-full duration-200 ${
        isFullBleedTool ? "pt-0 pb-0" : isDocTranslation ? "pt-10 pb-10" : "pt-4 pb-10 sm:pt-6"
      }`}
    >
      {/* Every tool renders the same UI as on its standalone page; this tells the shared
          layout it sits inside a journey (no site-header offset, no Quick Access bookmark). */}
      <ToolSurfaceProvider placement="journey">
        <Suspense fallback={<ToolSkeleton />}>{renderToolComponent()}</Suspense>
      </ToolSurfaceProvider>
    </div>
  );
}
