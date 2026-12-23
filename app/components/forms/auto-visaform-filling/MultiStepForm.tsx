// app/components/forms/reusable/multi-step-form.tsx
"use client";

import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { getFormConfig, extractInheritableCandidateData } from "@/lib/formConfig";
import { getBaseVisaCategory } from "@/lib/candidate/candidateSyncService";
import {
  getJourneyKeyForCandidate,
  isCategoryPrimary,
  resolveCandidateJourneyKey,
} from "@/lib/candidate/candidateKeys";
import { Header } from "./Header";
import { ProgressFooter } from "./ProgressFooter";
import { FormStep } from "./FormStep";
import { ReviewPage } from "./ReviewPage";
import type { Field as ConfigField } from "@/lib/formConfig/types";
import { ChevronLeft, ChevronRight, Check, FileText, Lock } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { useUserProfile } from "@/app/context/UserProfileContext";
import { useCandidate } from "@/app/context/CandidateContext";
import { buildApplicantRoster } from "@/lib/journey/applicantHelpers";
import { autoFillForm, mapFormToProfile } from "@/lib/autoFill/mapper";
import { getFormFieldOverrides, firstProfileValue } from "@/lib/autoFill/formOverrides";
import { useDocumentVaultStore } from "@/lib/document-vault/store";
import { DocumentRole } from "@/lib/document-vault/types";
import { useToast } from "@/app/components/shared/ToastProvider";
import { E, msg } from "@/lib/errors";
import { Loader } from "@/components/ui/spinner";
import { ExpandableTooltip } from "../../shared/ExpandableTooltip";
import { AlertCircle } from "lucide-react";
import { usePlan } from "@/app/context/PlanContext";
import { canUse as canUseForTier } from "@/lib/entitlements/helpers";
import { normalizePlanTier } from "@/lib/entitlements/config";
import { UpgradeModal } from "@/app/components/entitlements/UpgradeModal";
import { CreditLaunchModal } from "@/app/components/wallet/CreditLaunchModal";
import { useStandaloneToolUnlock } from "@/lib/wallet/useStandaloneToolUnlock";
import { smartFormResourceId } from "@/lib/wallet/catalog";
import { useFreePreview } from "./useFreePreview";
import { MobileBottomSheet } from "@/app/components/shared/table/MobileBottomSheet";
import { applyPrefillToEmptyFields } from "@/lib/forms/i130JourneyPrefill";
import { validateFieldValue } from "@/lib/forms/fieldValidation";
import { useResolveToolMode } from "@/lib/hooks/useResolveToolMode";
import type { ToolMode, JourneyToolContext, ToolModeProps } from "@/types/tool-mode";

// ============ TYPE DEFINITIONS ============
interface FormProgressDraft {
  id?: string;
  payload: Record<string, string>;
  current_step: number;
  current_question_index: number;
  view_mode: "form" | "review";
  completed?: boolean;
  progressive_sub_question_indices: Record<string, number>;
  last_saved_at: string;
  config_version: string;
}

interface FormProgressResponse {
  draft: FormProgressDraft | null;
  message?: string;
}

// ============ UTILITY FUNCTIONS ============
const createAbortController = (timeoutMs = 30000) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  return { controller, timeoutId };
};

const DRAFT_STORAGE_KEY = "visa_form_draft_backup";

const buildDraftStorageKey = (formCode: string, journeyKey = "global") =>
  `${DRAFT_STORAGE_KEY}:${formCode.toLowerCase()}:${journeyKey}`;

const readDraftBackup = (formCode: string, journeyKey = "global") => {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(buildDraftStorageKey(formCode, journeyKey));
    if (raw) {
      const parsed = JSON.parse(raw) as { draft?: FormProgressDraft };
      if (parsed?.draft) return parsed.draft;
    }
    // Fallback to legacy global backup only for journey candidate keys — never for
    // "global" itself (avoids double-read) or "standalone" (must stay isolated).
    if (journeyKey !== "global" && journeyKey !== "standalone") {
      const fallbackRaw = window.localStorage.getItem(buildDraftStorageKey(formCode, "global"));
      if (fallbackRaw) {
        const parsed = JSON.parse(fallbackRaw) as { draft?: FormProgressDraft };
        return parsed?.draft ?? null;
      }
    }
    return null;
  } catch {
    return null;
  }
};

const writeDraftBackup = (formCode: string, draft: FormProgressDraft, journeyKey = "global") => {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(
      buildDraftStorageKey(formCode, journeyKey),
      JSON.stringify({ draft })
    );
  } catch {
    // Ignore storage quota/private mode failures.
  }
};

const clearDraftBackup = (formCode: string, journeyKey = "global") => {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.removeItem(buildDraftStorageKey(formCode, journeyKey));
  } catch {
    // Ignore storage errors.
  }
};

const FORM_ID_MAPPING: Record<string, string> = {
  i130: "i-130-petition",
  i130a: "i-130a-supplemental",
  i129f: "i-129f-petition",
  i912: "i-912-waiver",
  i864: "i-864-affidavit",
  i864a: "i-864a-contract",
  i864ez: "i-864ez-affidavit",
  i693: "i-693-medical",
  ds260: "ds-260",
};

type ViewType = "form" | "review";

/**
 * True when a card counts as answered: its own key has a value, its checkbox
 * options hold a "Yes", or any (nested) sub-question is filled — hidden group
 * cards like full_name_group carry their answers in sub-questions only.
 */
const fieldHasAnswer = (
  f: ConfigField | null | undefined,
  data: Record<string, string>
): boolean => {
  if (!f) return false;
  if ((data[f.key] ?? "").trim() !== "") return true;
  if (f.type === "checkbox" && f.options?.some((opt) => data[opt.pdfKey || opt.value] === "Yes")) {
    return true;
  }
  return (f.subQuestions ?? []).some((sub) => fieldHasAnswer(sub as ConfigField, data));
};

export interface MultiStepFormProps extends ToolModeProps {
  formCode: string;
  onClose?: () => void;
  isEmbedded?: boolean;
  showHeader?: boolean;
  applicantId?: string | null;
  initialJourneyKey?: string | null;
  /**
   * Journey mode: suggested answers from the journey (lib/forms/i130JourneyPrefill.ts). Filled
   * only into empty fields, and the questions stay visible so the user can change them.
   */
  journeyPrefill?: Record<string, string> | null;
}

const getLastAnsweredIndex = (fields: ConfigField[], data: Record<string, string>) => {
  let lastIndex = 0;
  for (let i = 0; i < fields.length; i++) {
    const field = fields[i];
    if (field.condition && !field.condition(data)) continue;
    const value = data[field.key];
    if (value && value !== "") {
      lastIndex = i;
    } else {
      break;
    }
  }
  return lastIndex;
};

export function MultiStepForm({
  formCode,
  mode: propMode,
  journeyContext: propJourneyContext,
  journeyTier: propJourneyTier,
  onClose,
  isEmbedded = false,
  showHeader,
  applicantId = null,
  initialJourneyKey = null,
  journeyPrefill = null,
}: MultiStepFormProps) {
  const { isJourney, journeyContext, journeyTier } = useResolveToolMode({
    mode: propMode,
    journeyContext: propJourneyContext,
    journeyTier: propJourneyTier,
  });

  const shouldShowHeader = showHeader ?? !isJourney;

  const plan = usePlan();
  // Journey mode follows the journey's own plan. Standalone is paid with credits
  // even by plan holders, one form at a time: only an unlock of THIS form (or an
  // older whole-tool unlock / legacy "smart" add-on, which /api/wallet reports as
  // every form unlocked) gives the full filler. Journey passes null so it never
  // reads wallet unlocks. The PDF route re-checks all of this server-side.
  const formWallet = useStandaloneToolUnlock(isJourney ? null : smartFormResourceId(formCode));
  const candidateCtx = useCandidate();
  // Isolate candidate details strictly to Journey mode
  const activeCandidate = isJourney ? candidateCtx.activeCandidate : null;
  const candidates = isJourney ? candidateCtx.candidates : [];
  const setActiveCandidateId = candidateCtx.setActiveCandidateId;
  const isMultiCandidate = isJourney ? candidateCtx.isMultiCandidate : false;

  const candidateTier = isJourney ? activeCandidate?.tier : null;
  // plan.journeyTiers is keyed by journey_type (and by base category for slot-1 rows),
  // so look it up by the active candidate's journey key, not by candidate id / row id.
  const activeKeyForTier = isJourney ? candidateCtx.activeJourneyKey?.toLowerCase() || "" : "";
  const journeyTiersTier = isJourney
    ? plan?.journeyTiers?.[activeKeyForTier] ||
      plan?.journeyTiers?.[activeKeyForTier.replace(/[^a-z0-9]/g, "")]
    : null;

  // In journey mode: use the journey's own tier (journeyTier or journeyContext.subscriptionTier,
  // falling back to activeCandidate.tier or plan.journeyTiers).
  const journeyPlanTier = normalizePlanTier(
    isJourney
      ? (journeyTier ??
          journeyContext?.subscriptionTier ??
          candidateTier ??
          journeyTiersTier ??
          (plan?.tier !== "free" ? plan.tier : "free"))
      : plan.tier
  );
  const canUseFullFiller = isJourney
    ? canUseForTier("smart_form_filler", journeyPlanTier, plan.purchasedAddons)
    : formWallet.unlocked;
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [formData, setFormData] = useState<Record<string, string>>({});

  const config = useMemo(() => getFormConfig(formCode), [formCode]);

  const { isFreePreview, hasReachedLimit, limit, atOrPastAnchor, pastAnchor, stepPastAnchor } =
    useFreePreview({
      canUseSmartFormFiller: canUseFullFiller,
      formFields: config?.formFields || [],
      formData,
      configuredLimit: config?.freePreviewLimit,
      untilKey: config?.freePreviewUntilKey,
    });
  const [view, setView] = useState<ViewType>("form");
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(true);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const [navigationDirection, setNavigationDirection] = useState<"next" | "prev">("next");
  const [progressiveSubQuestionIndices, setProgressiveSubQuestionIndices] = useState<
    Record<string, number>
  >({});
  const [isClient, setIsClient] = useState(false);
  const [showSectionIntro, setShowSectionIntro] = useState(false);
  const [introVisible, setIntroVisible] = useState(false);
  const [cameFromIntro, setCameFromIntro] = useState(false);
  const savedScrollPosition = useRef<number>(0);
  const hasShownInitialIntro = useRef(false);

  const activeCandId = isJourney
    ? activeCandidate?.id || journeyContext?.candidateId || candidateCtx.activeCandidateId
    : null;
  const activeCategory = isJourney
    ? activeCandidate?.visaCategory || journeyContext?.journeyCategory || "IR-5"
    : "";
  // Draft key = the journey key of the candidate in THIS journey's category (its slot),
  // further scoped by `applicantId` when filling per-applicant forms (e.g. F-4 DS-260).
  const baseDraftJourneyKey = initialJourneyKey?.trim()
    ? initialJourneyKey.trim()
    : isJourney
      ? activeCandId
        ? resolveCandidateJourneyKey(
            candidates,
            journeyContext?.journeyCategory || activeCategory,
            activeCandId
          )
        : candidateCtx.activeJourneyKey || "candidate-1"
      : "standalone";
  const normalizedApplicantId = applicantId?.trim() || null;
  const draftJourneyKey = normalizedApplicantId
    ? `${baseDraftJourneyKey}:${normalizedApplicantId}`
    : baseDraftJourneyKey;

  const activeApplicantRecord = useMemo(() => {
    if (!normalizedApplicantId) return null;
    const sourceCandidate = activeCandidate ?? candidateCtx?.activeCandidate ?? null;
    const roster = buildApplicantRoster(sourceCandidate);
    return roster.find((a) => a.id === normalizedApplicantId) || null;
  }, [normalizedApplicantId, activeCandidate, candidateCtx?.activeCandidate]);
  const { user, isLoading: isAuthLoading } = useAuth();
  const {
    profile: userProfile,
    isProfileLoading: isContextProfileLoading,
    updateProfile,
  } = useUserProfile();
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isSavingToVault, setIsSavingToVault] = useState(false);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSessionValid, setIsSessionValid] = useState(true);
  const [isNavigating, setIsNavigating] = useState(false);
  // Set when Next is blocked by a format error, so the card shows every error.
  const [showFieldErrors, setShowFieldErrors] = useState(false);
  const [isAutoSaving, setIsAutoSaving] = useState(false);
  const [draftStatus, setDraftStatus] = useState<"draft" | "completed">("draft");
  const [inheritedInfo, setInheritedInfo] = useState<{
    isInherited: boolean;
    count: number;
    sourceName: string;
  } | null>(null);
  // Keys of fields the user has edited themselves this session. The review page uses this
  // to tell which carried-over (pre-filled) answers the user has NOT touched yet.
  const [editedKeys, setEditedKeys] = useState<Set<string>>(new Set());
  // Mirror of draftStatus for reads inside dependency-free callbacks (handleChange).
  const draftStatusRef = useRef(draftStatus);
  useEffect(() => {
    draftStatusRef.current = draftStatus;
  }, [draftStatus]);
  const { showToast } = useToast();
  const {
    config: vaultConfig,
    reloadDocuments,
    initialize: initializeVault,
  } = useDocumentVaultStore();
  const prevStepRef = useRef(currentStep);
  const saveTimerRef = useRef<number | null>(null);
  const jumpTargetQuestionIndexRef = useRef<number | null>(null);
  // Records the `${formCode}:${userId}` we've already hydrated for. The
  // initialization effect below reads/writes this so it hydrates form state
  // EXACTLY ONCE per (form, user). Auth contexts re-emit a fresh `user` object
  // on token refresh / tab refocus / profile save-back; without this guard
  // every such re-emit would re-run the initializer and overwrite live edits
  // with a staler server draft (or blank the form on a fetch timeout).
  const hydratedKeyRef = useRef<string | null>(null);
  const draftDataRef = useRef({
    formData: formData,
    currentStep: currentStep,
    currentQuestionIndex: currentQuestionIndex,
    view: view,
    progressiveSubQuestionIndices: progressiveSubQuestionIndices,
  });

  useEffect(() => {
    setIsClient(true);
  }, []);

  const [isReady, setIsReady] = useState(false);

  // ============ CONSOLIDATED INITIALIZATION EFFECT ============
  // Hydrate form state ONCE per (formCode, user). We wait for auth to settle
  // (isAuthLoading === false) so we hydrate with the correct identity, then
  // mark the key as hydrated so later `user` re-emits can never re-run this and
  // clobber the user's in-progress edits.
  useEffect(() => {
    if (!isClient || !config || isAuthLoading) return;

    const userId = user?.id ?? null;
    const hydrationKey = `${formCode}:${userId ?? "anon"}:${draftJourneyKey}`;
    if (hydratedKeyRef.current === hydrationKey) return;
    // Claim the key synchronously (before any await) so a concurrent re-render
    // or React StrictMode double-invoke can't kick off a second hydration.
    hydratedKeyRef.current = hydrationKey;

    let isMounted = true;
    setDraftLoaded(false);
    setProfileLoaded(false);

    const initializeForm = async () => {
      try {
        let draftData: FormProgressDraft | null = null;

        // Load draft first if user is authenticated
        if (user) {
          try {
            const res = await fetch(
              `/api/visa-forms/${formCode}/progress?journey_key=${draftJourneyKey}`,
              {
                signal: AbortSignal.timeout(5000), // 5s timeout for draft fetch
              }
            );
            if (res.ok) {
              const data = (await res.json()) as FormProgressResponse;
              draftData = data.draft;
            }
          } catch (draftErr) {
            console.warn("Failed to load draft, proceeding with fresh form:", draftErr);
          }
        }

        if (!draftData) {
          draftData = readDraftBackup(formCode, draftJourneyKey);
        }

        // Legacy fallback: if Principal had an unscoped draft before per-applicant scoping, load it once
        if (
          !draftData &&
          normalizedApplicantId === "principal" &&
          baseDraftJourneyKey !== draftJourneyKey
        ) {
          if (user) {
            try {
              const legacyRes = await fetch(
                `/api/visa-forms/${formCode}/progress?journey_key=${encodeURIComponent(
                  baseDraftJourneyKey
                )}`,
                { signal: AbortSignal.timeout(5000) }
              );
              if (legacyRes.ok) {
                const legacyJson = (await legacyRes.json()) as FormProgressResponse;
                draftData = legacyJson.draft;
              }
            } catch {
              // ignore fallback fetch error
            }
          }
          if (!draftData) {
            draftData = readDraftBackup(formCode, baseDraftJourneyKey);
          }
        }

        let inheritedPayload: Record<string, string> | null = null;

        // If in JOURNEY mode (and not filling a specific F-4 applicant slot), attempt to inherit data from any sibling candidate.
        // Same-journey siblings (same visa category base) get a full clone — all fields are copied
        // and the user just corrects the candidate-distinct ones (DOB, passport, name etc.).
        // Cross-journey siblings only share petitioner/household fields.
        if (isJourney && !normalizedApplicantId) {
          const currentCandId =
            journeyContext?.candidateId ||
            activeCandidate?.id ||
            candidateCtx?.activeCandidateId ||
            "candidate-1";
          const activeBase = getBaseVisaCategory(
            activeCandidate?.visaCategory || journeyContext?.journeyCategory || "IR-5"
          );
          const normBase = activeBase.toLowerCase().replace(/[^a-z0-9]/g, "");

          const candidateKeysToCheck: { key: string; name: string; sameJourney: boolean }[] = [];
          const seenKeys = new Set<string>([draftJourneyKey]);

          // 1. Structured candidate profiles in roster
          const siblingCandidates = (candidates || []).filter((c) => c.id !== currentCandId);
          if (siblingCandidates.length > 0) {
            siblingCandidates.forEach((s) => {
              const sBase = getBaseVisaCategory(s.visaCategory || activeBase);
              const sKey = getJourneyKeyForCandidate({
                ...s,
                visaCategory: s.visaCategory || activeBase,
              });
              if (!seenKeys.has(sKey)) {
                seenKeys.add(sKey);
                const sName = s.fullName || s.label || s.name?.first || "Another Candidate";
                const sameJourney = sBase === activeBase;
                candidateKeysToCheck.push({ key: sKey, name: sName, sameJourney });
              }
            });
          }

          // 2. Add canonical fallback candidate keys (handles unfilled rosters & order-agnostic filling)
          const fallbackCandidates: { key: string; name: string; sameJourney: boolean }[] = [];
          const currentCand = (candidates || []).find((c) => c.id === currentCandId);
          if (currentCand ? !isCategoryPrimary(currentCand) : currentCandId !== "candidate-1") {
            // Target is this category's Candidate 2 / 3 -> check its Candidate 1 first
            fallbackCandidates.push({ key: normBase, name: "Candidate 1", sameJourney: true });
            fallbackCandidates.push({
              key: `${normBase}-journey`,
              name: "Candidate 1",
              sameJourney: true,
            });
            fallbackCandidates.push({ key: "candidate-1", name: "Candidate 1", sameJourney: true });
            fallbackCandidates.push({
              key: "global",
              name: "Primary Candidate",
              sameJourney: true,
            });
          } else {
            // Target is this category's Candidate 1 -> check Candidate 2 / 3
            fallbackCandidates.push({
              key: `${normBase}_candidate2`,
              name: "Candidate 2",
              sameJourney: true,
            });
            fallbackCandidates.push({
              key: `${normBase}_candidate-2`,
              name: "Candidate 2",
              sameJourney: true,
            });
            fallbackCandidates.push({
              key: `${normBase}_candidate3`,
              name: "Candidate 3",
              sameJourney: true,
            });
            fallbackCandidates.push({ key: "candidate-2", name: "Candidate 2", sameJourney: true });
          }

          // Cross-journey fallbacks (e.g. IR-1 <-> IR-5 share petitioner fields)
          const crossCategoryBases = ["ir5", "ir1", "ir2", "f4"].filter((b) => b !== normBase);
          crossCategoryBases.forEach((cBase) => {
            fallbackCandidates.push({ key: cBase, name: "Other Journey", sameJourney: false });
            fallbackCandidates.push({
              key: `${cBase}_candidate2`,
              name: "Other Journey Candidate",
              sameJourney: false,
            });
          });

          fallbackCandidates.forEach((entry) => {
            if (!seenKeys.has(entry.key)) {
              seenKeys.add(entry.key);
              candidateKeysToCheck.push(entry);
            }
          });

          for (const candInfo of candidateKeysToCheck) {
            let siblingDraft: FormProgressDraft | null = null;
            if (user) {
              try {
                const sRes = await fetch(
                  `/api/visa-forms/${formCode}/progress?journey_key=${candInfo.key}`,
                  { signal: AbortSignal.timeout(3000) }
                );
                if (sRes.ok) {
                  const sData = (await sRes.json()) as FormProgressResponse;
                  if (sData.draft?.payload && Object.keys(sData.draft.payload).length > 0) {
                    siblingDraft = sData.draft;
                  }
                }
              } catch {
                // Ignore network issues for fallback inheritance
              }
            }
            if (!siblingDraft) {
              siblingDraft = readDraftBackup(formCode, candInfo.key);
            }

            if (siblingDraft?.payload) {
              const hasValues = Object.values(siblingDraft.payload).some(
                (v) => typeof v === "string" && v.trim() !== ""
              );
              if (!hasValues) continue;

              const { inheritedData, inheritedKeys } = extractInheritableCandidateData(
                formCode,
                config.formFields,
                siblingDraft.payload,
                activeCandidate
                  ? {
                      fullName: activeCandidate.fullName,
                      name: activeCandidate.name,
                      dateOfBirth: activeCandidate.dateOfBirth,
                      placeOfBirth: activeCandidate.placeOfBirth,
                      passportNumber: activeCandidate.passportNumber,
                      cnic: activeCandidate.cnic,
                    }
                  : undefined,
                { sameJourney: candInfo.sameJourney }
              );
              if (inheritedKeys.length > 0) {
                inheritedPayload = inheritedData;
                if (isMounted) {
                  setInheritedInfo({
                    isInherited: true,
                    count: inheritedKeys.length,
                    sourceName: candInfo.name,
                  });
                }
                break; // Inherited from first valid sibling with data
              }
            }
          }
        }

        if (!isMounted) return;

        // Build sections for validation
        const sectionMap = new Map<string, ConfigField[]>();
        config.formFields.forEach((field: ConfigField) => {
          const section = field.section ?? "General";
          if (!sectionMap.has(section)) sectionMap.set(section, []);
          sectionMap.get(section)!.push(field);
        });
        const sections = Array.from(sectionMap.entries())
          .filter(([, fields]) => fields.length > 0)
          .map(([title, fields]) => ({ title, fields }));

        // Check whether current draft is empty (no user entered fields other than default relationship)
        const isCurrentDraftEmpty =
          !draftData ||
          !draftData.payload ||
          !Object.entries(draftData.payload).some(
            ([k, v]) => typeof v === "string" && v.trim() !== "" && k !== "relationship"
          );

        // Validate and restore draft or initialize fresh
        if (draftData && sections.length > 0 && !isCurrentDraftEmpty) {
          // Validate step is within bounds
          const validStep = Math.min(Math.max(1, draftData.current_step || 1), sections.length);

          // Validate question index against visible fields
          const draftFormData = draftData.payload || {};
          const section = sections[validStep - 1];
          const validFields =
            section?.fields.filter((f) => !f.condition || f.condition(draftFormData)) || [];
          const validQuestionIndex = Math.min(
            Math.max(0, draftData.current_question_index || 0),
            Math.max(0, validFields.length - 1)
          );

          // Restore fields that exist in config, including nested conditional sub-questions
          const collectFieldKeys = (fields: ConfigField[]): Set<string> => {
            const keys = new Set<string>();
            const walk = (items: ConfigField[]) => {
              items.forEach((f) => {
                keys.add(f.key);
                if (f.options) {
                  f.options.forEach((opt) => {
                    const name = opt.pdfKey || opt.value;
                    keys.add(name);
                  });
                }
                if (f.subQuestions && f.subQuestions.length > 0) {
                  walk(f.subQuestions as ConfigField[]);
                }
              });
            };
            walk(fields);
            return keys;
          };

          const validKeys = collectFieldKeys(config.formFields);
          const validatedPayload: Record<string, string> = {};
          Object.entries(draftData.payload || {}).forEach(([key, value]) => {
            if (!validKeys.has(key)) return;
            if (typeof value !== "string") return;
            validatedPayload[key] = value;
          });

          // Merge inherited fields for any fields that are empty in the current draft
          if (inheritedPayload) {
            Object.entries(inheritedPayload).forEach(([key, value]) => {
              if (
                validKeys.has(key) &&
                (!validatedPayload[key] || validatedPayload[key].trim() === "")
              ) {
                validatedPayload[key] = value;
              }
            });
          }

          // Journey-mode I-130: auto-seed the relationship from the visa category.
          let journeySkippedRelationship = false;
          if (isJourney && formCode === "i130") {
            const cat = (
              journeyContext?.journeyCategory ||
              activeCandidate?.visaCategory ||
              ""
            ).toUpperCase();
            let defaultRel: string | null = null;
            if (cat.includes("IR-5") || cat.includes("IR5")) defaultRel = "Parent";
            else if (
              cat.includes("IR-1") ||
              cat.includes("CR-1") ||
              cat.includes("IR1") ||
              cat.includes("CR1")
            )
              defaultRel = "Spouse";
            else if (cat.includes("IR-2") || cat.includes("IR2")) defaultRel = "Child";
            else if (cat.includes("F-4") || cat.includes("F4")) defaultRel = "BrotherSister";

            if (defaultRel) {
              validatedPayload.relationship = defaultRel;
              // F-4 keeps the relationship card on screen: its follow-ups (item 1.a, adoption)
              // are pre-filled from the journey and the user must be able to see and change them.
              journeySkippedRelationship = defaultRel !== "BrotherSister";
            }
            Object.assign(
              validatedPayload,
              applyPrefillToEmptyFields(validatedPayload, journeyPrefill)
            );
          }

          if (isMounted) {
            setFormData(validatedPayload);
            setCurrentStep(validStep);
            const resolvedQuestionIndex =
              journeySkippedRelationship && validStep === 1 && validQuestionIndex === 0
                ? 1
                : validQuestionIndex;
            setCurrentQuestionIndex(resolvedQuestionIndex);
            setView((draftData.view_mode || "form") as ViewType);
            setDraftStatus(draftData.completed ? "completed" : "draft");
            setProgressiveSubQuestionIndices(draftData.progressive_sub_question_indices || {});
            setLastSavedAt(draftData.last_saved_at || null);
          }
        } else {
          // Fresh form initialization (pre-filled with Candidate shared / cloned data)
          const initialData = {
            ...config.getInitialFormData(),
            ...(inheritedPayload || {}),
          };
          if (formCode === "ds260" && activeApplicantRecord?.fullName) {
            const nameParts = activeApplicantRecord.fullName.trim().split(/\s+/).filter(Boolean);
            if (nameParts.length > 0 && !initialData["S01-Q001_GivenName"]) {
              initialData["S01-Q001_GivenName"] =
                nameParts.length === 1 ? nameParts[0] : nameParts.slice(0, -1).join(" ");
            }
            if (nameParts.length > 1 && !initialData["S01-Q001_FamilyName"]) {
              initialData["S01-Q001_FamilyName"] = nameParts[nameParts.length - 1];
            }
          }
          const initialSubs: Record<string, number> = {};

          // Journey-mode I-130: auto-seed the relationship from the visa category and
          // skip straight past the locked relationship card (start at question index 1).
          let freshJourneySkippedRelationship = false;
          if (isJourney && formCode === "i130") {
            const cat = (
              journeyContext?.journeyCategory ||
              activeCandidate?.visaCategory ||
              ""
            ).toUpperCase();
            let defaultRel: string | null = null;
            if (cat.includes("IR-5") || cat.includes("IR5")) defaultRel = "Parent";
            else if (
              cat.includes("IR-1") ||
              cat.includes("CR-1") ||
              cat.includes("IR1") ||
              cat.includes("CR1")
            )
              defaultRel = "Spouse";
            else if (cat.includes("IR-2") || cat.includes("IR2")) defaultRel = "Child";
            else if (cat.includes("F-4") || cat.includes("F4")) defaultRel = "BrotherSister";

            if (defaultRel) {
              initialData.relationship = defaultRel;
              // F-4: show the card (see the draft path above).
              freshJourneySkippedRelationship = defaultRel !== "BrotherSister";
            }
            Object.assign(initialData, applyPrefillToEmptyFields(initialData, journeyPrefill));
          }

          if (isMounted) {
            setFormData(initialData);
            setCurrentStep(1);
            setCurrentQuestionIndex(freshJourneySkippedRelationship ? 1 : 0);
            setView("form");
            setDraftStatus("draft");
            setProgressiveSubQuestionIndices(initialSubs);
            setLastSavedAt(null);
          }
        }

        if (isMounted) {
          setDraftLoaded(true);
          setIsReady(true);
        }
      } catch (error) {
        console.error("Form initialization failed:", error);
        if (isMounted) {
          setFormData(config.getInitialFormData());
          setDraftLoaded(true);
          setIsReady(true);
        }
      }
    };

    initializeForm();

    return () => {
      isMounted = false;
    };
    // Depend on the stable user ID, not the `user` object — the object gets a
    // new reference on every auth re-emit, which used to re-run this whole
    // initializer and wipe the form. The ref guard above enforces once-per-key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isClient, config, user?.id, formCode, isAuthLoading, draftJourneyKey]);

  // ============ SESSION VALIDATION ============
  useEffect(() => {
    if (!user) {
      setIsSessionValid(false);
    } else {
      setIsSessionValid(true);
    }
  }, [user]);

  useEffect(() => {
    if (user && !vaultConfig) {
      initializeVault(user.id);
    }
  }, [user, vaultConfig, initializeVault]);

  // Detect scroll direction for mobile menu visibility - REMOVED (unused)
  // This was previously used but is no longer needed

  // Auto-fill from central UserProfileContext (no direct Supabase call)
  // IMPORTANT: wait for `draftLoaded` first. The draft/initial form data is set by
  // the async initialization effect; if auto-fill ran before that, the later
  // setFormData(draft) would overwrite (wipe) the auto-filled values. Gating on
  // draftLoaded guarantees we merge INTO the loaded form data instead of racing it.
  //
  // STANDALONE mode: no profile pre-fill at all — the user starts with a blank form.
  // JOURNEY mode: candidate-specific fields (beneficiary name, DOB, passport, CNIC)
  //   are overridden from the active candidate; global autoFillForm also runs to
  //   populate petitioner/sponsor fields from the user profile.
  useEffect(() => {
    if (isContextProfileLoading || profileLoaded || !draftLoaded) return;

    // Standalone: skip all profile pre-fill; just mark as loaded so the gate
    // doesn't block further renders.
    if (!isJourney) {
      setProfileLoaded(true);
      return;
    }

    // Journey: proceed with profile + candidate pre-fill.
    if (!userProfile) {
      setProfileLoaded(true);
      return;
    }

    setFormData((prev) => {
      // Use current form structure as template for auto-fill
      const autoData = autoFillForm(userProfile, prev) as Record<string, string>;

      const merged = { ...prev };
      const overrides = getFormFieldOverrides(formCode);

      // Global mapper: only fill fields that are still empty (don't touch drafts).
      // Fields with a per-form override are NEVER filled from the global map —
      // the global path may be the WRONG PERSON for this form (e.g. I-130 Part 1
      // asks the SPONSOR's name; the top-level profile is the beneficiary's).
      Object.entries(autoData).forEach(([key, value]) => {
        if (!merged[key] && !(key in overrides)) {
          merged[key] = value;
        }
      });

      // Per-form overrides: for these fields the central profile (e.g. passport-derived
      // beneficiary data) is the SOURCE OF TRUTH, so OVERWRITE any stale value already
      // in the form — a previously-saved draft, or a wrong-person value the global
      // mapper filled (I-130A / DS-260 "you" = beneficiary, not petitioner). We only
      // overwrite when the profile actually has a value, so we never blank a field.
      const profileForOverride: Record<string, unknown> = {
        ...(userProfile as unknown as Record<string, unknown>),
      };

      // activeCandidate is already null in standalone (see line ~223), so this
      // block only runs in journey mode — but guard it anyway for safety.
      if (activeCandidate) {
        const candBeneficiary: Record<string, unknown> = {
          ...((profileForOverride.beneficiary as Record<string, unknown>) || {}),
        };
        if (activeCandidate.fullName) {
          candBeneficiary.fullName = activeCandidate.fullName;
        }
        // Structured name is on the candidate's `name` (PersonName), not flat first/last fields.
        const candName = activeCandidate.name;
        if (candName?.first || candName?.middle || candName?.last) {
          candBeneficiary.name = {
            ...((candBeneficiary.name as Record<string, unknown>) || {}),
            ...(candName?.first ? { first: candName.first } : {}),
            ...(candName?.middle ? { middle: candName.middle } : {}),
            ...(candName?.last ? { last: candName.last } : {}),
          };
        }
        if (activeCandidate.dateOfBirth) candBeneficiary.dateOfBirth = activeCandidate.dateOfBirth;
        if (activeCandidate.placeOfBirth)
          candBeneficiary.placeOfBirth = activeCandidate.placeOfBirth;
        if (activeCandidate.passportNumber)
          candBeneficiary.passportNumber = activeCandidate.passportNumber;
        if (activeCandidate.cnic) candBeneficiary.cnic = activeCandidate.cnic;

        profileForOverride.beneficiary = candBeneficiary;
      }

      for (const [formKey, paths] of Object.entries(overrides)) {
        const val = firstProfileValue(profileForOverride, paths);
        if (val) merged[formKey] = val;
      }

      return merged;
    });
    setProfileLoaded(true);
  }, [
    isJourney,
    userProfile,
    isContextProfileLoading,
    profileLoaded,
    draftLoaded,
    activeCandidate,
    formCode,
  ]);

  const sections = useMemo(() => {
    if (!config) return [];
    const sectionMap = new Map<string, ConfigField[]>();
    config.formFields.forEach((field: ConfigField) => {
      const section = field.section ?? "General";
      if (!sectionMap.has(section)) sectionMap.set(section, []);
      sectionMap.get(section)!.push(field);
    });
    return Array.from(sectionMap.entries())
      .filter(([, fields]) => fields.length > 0)
      .map(([title, fields]) => ({ title, fields }));
  }, [config]);

  const totalSteps = sections.length;
  const currentSection = sections[currentStep - 1];

  // Visible fields for the current section
  const visibleFields = useMemo(() => {
    if (!currentSection) return [];
    return currentSection.fields.filter((field) => {
      if (field.condition && !field.condition(formData)) return false;
      return true;
    });
  }, [currentSection, formData]);

  // Sync question index when section changes
  useEffect(() => {
    if (!currentSection) return;

    let targetIndex: number;
    if (jumpTargetQuestionIndexRef.current !== null) {
      targetIndex = jumpTargetQuestionIndexRef.current;
      jumpTargetQuestionIndexRef.current = null;
    } else {
      targetIndex = getLastAnsweredIndex(visibleFields, formData);
    }

    setCurrentQuestionIndex(targetIndex);

    // Initialize progressive sub-question index for the current field
    const currentField = visibleFields[targetIndex];
    if (currentField?.subQuestions && currentField.subQuestions.length > 0) {
      // Check if any subQuestions are non-conditional (should show immediately)
      const hasNonConditionalSubQ = currentField.subQuestions.some(
        (subQ) => !subQ.condition || subQ.condition(formData)
      );
      if (hasNonConditionalSubQ && !progressiveSubQuestionIndices[currentField.key]) {
        // Initialize to 0 to show first subQuestion immediately
        setProgressiveSubQuestionIndices((prev) => ({
          ...prev,
          [currentField.key]: 0,
        }));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep]);

  // Automatically initialize/reset progressive sub-question index when formData changes
  useEffect(() => {
    const currentField = visibleFields[currentQuestionIndex];
    if (currentField?.subQuestions && currentField.subQuestions.length > 0) {
      const currentSubCount = progressiveSubQuestionIndices[currentField.key];
      const hasVisibleSubQ = currentField.subQuestions.some(
        (subQ) => !subQ.condition || subQ.condition(formData)
      );

      if (currentSubCount === undefined && hasVisibleSubQ) {
        setProgressiveSubQuestionIndices((prev) => ({
          ...prev,
          [currentField.key]: 0,
        }));
      } else if (currentSubCount !== undefined && !hasVisibleSubQ) {
        setProgressiveSubQuestionIndices((prev) => {
          const copy = { ...prev };
          delete copy[currentField.key];
          return copy;
        });
      }
    }
  }, [formData, visibleFields, currentQuestionIndex, progressiveSubQuestionIndices]);

  // Auto-expand first section on mount, and auto-expand/collapse on step change
  useEffect(() => {
    // Only expand/collapse when step actually changes, not on every render
    if (prevStepRef.current !== currentStep) {
      if (currentSection && sections.length > 0) {
        setExpandedSections(new Set([currentSection.title]));

        // Show intro card for new section
        setShowSectionIntro(true);
        setIntroVisible(true);
      }
      prevStepRef.current = currentStep;
    }
  }, [currentStep, currentSection, sections.length]);

  // Show intro on first load
  useEffect(() => {
    if (isReady && currentSection && !hasShownInitialIntro.current) {
      hasShownInitialIntro.current = true;
      setShowSectionIntro(true);
      setIntroVisible(true);
    }
  }, [isReady, currentSection]);

  // Save and restore scroll position when intro card appears/disappears
  useEffect(() => {
    if (showSectionIntro && introVisible) {
      // Save scroll position before intro appears
      savedScrollPosition.current = window.scrollY;
    } else if (!showSectionIntro && !introVisible && savedScrollPosition.current > 0) {
      // Restore scroll position after intro disappears (both auto and manual)
      const position = savedScrollPosition.current;
      requestAnimationFrame(() => {
        window.scrollTo({
          top: position,
          behavior: "instant" as ScrollBehavior,
        });
      });
      savedScrollPosition.current = 0;
    }
  }, [showSectionIntro, introVisible]);

  const fieldsToRender = visibleFields.slice(0, currentQuestionIndex + 1);

  // Granular progress: completed sections + within-section progress
  const progress = useMemo(() => {
    if (totalSteps === 0) return 0;

    // Ensure valid step
    if (currentStep > totalSteps) return 100;
    if (currentStep < 1) return 0;

    const sectionWeight = 100 / totalSteps;
    const completedSections = (currentStep - 1) * sectionWeight;

    // Only calculate within-section progress if fields exist
    let withinProgress = 0;
    if (visibleFields.length > 0 && currentQuestionIndex >= 0) {
      withinProgress = ((currentQuestionIndex + 1) / visibleFields.length) * sectionWeight;
    } else if (visibleFields.length > 0) {
      withinProgress = 0; // Haven't answered any questions yet
    } else {
      withinProgress = sectionWeight; // No visible fields, mark section complete
    }

    return Math.min(100, Math.max(0, completedSections + withinProgress));
  }, [currentStep, totalSteps, currentQuestionIndex, visibleFields.length]);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
      const { name, value, type } = e.target;
      const checked = (e.target as HTMLInputElement).checked;

      // The user is editing a form they'd already finalized (Download / Save to
      // Vault marked it "completed", which switches off autosave AND the local
      // backup). Re-open it as a draft so this edit — and every edit after —
      // starts persisting again. Guarded by the ref so it fires only on the
      // first post-completion edit, not on every keystroke.
      if (draftStatusRef.current === "completed") {
        setDraftStatus("draft");
      }

      // Remember that the user touched this field (used by the review page to flag
      // carried-over answers that were never looked at).
      setEditedKeys((prev) => (prev.has(name) ? prev : new Set(prev).add(name)));

      setFormData((prev) => {
        const newData = {
          ...prev,
          [name]: type === "checkbox" ? (checked ? "Yes" : "") : value,
        };

        // Special side effect for I-130: If beneficiary is NOT employed, set employer name to "Unemployed"
        if (name === "beneficiary_isEmployed" && value === "No") {
          newData["beneficiary_employerName"] = "Unemployed";
        }

        return newData;
      });
    },
    []
  );

  // Update ref whenever data changes (no effect dependency)
  useEffect(() => {
    draftDataRef.current = {
      formData,
      currentStep,
      currentQuestionIndex,
      view,
      progressiveSubQuestionIndices,
    };
  }, [formData, currentStep, currentQuestionIndex, view, progressiveSubQuestionIndices]);

  useEffect(() => {
    if (!draftLoaded || draftStatus === "completed") return;

    const draftSnapshot: FormProgressDraft = {
      payload: formData,
      current_step: currentStep,
      current_question_index: currentQuestionIndex,
      view_mode: view,
      progressive_sub_question_indices: progressiveSubQuestionIndices,
      last_saved_at: lastSavedAt ?? new Date().toISOString(),
      config_version: "v1",
      completed: false,
    };

    writeDraftBackup(formCode, draftSnapshot, draftJourneyKey);
  }, [
    draftLoaded,
    draftStatus,
    formCode,
    formData,
    currentStep,
    currentQuestionIndex,
    view,
    progressiveSubQuestionIndices,
    lastSavedAt,
  ]);

  // ============ DEBOUNCED AUTOSAVE EFFECT ============
  useEffect(() => {
    if (!draftLoaded || !user || !isSessionValid || draftStatus === "completed") {
      return;
    }

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = window.setTimeout(async () => {
      if (!user || !isSessionValid) return;

      setSaveError(null);
      setIsAutoSaving(true);

      try {
        const { controller, timeoutId } = createAbortController(10000); // 10s timeout

        const res = await fetch(`/api/visa-forms/${formCode}/progress`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            payload: formData,
            current_step: currentStep,
            current_question_index: currentQuestionIndex,
            view_mode: view,
            progressive_sub_question_indices: progressiveSubQuestionIndices,
            journey_key: draftJourneyKey,
            config_version: "v1",
            completed: false,
          }),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!res.ok) {
          const errorData = await res.json().catch(() => ({}));
          throw new Error(errorData.error || `Save failed (${res.status})`);
        }

        const data = (await res.json()) as FormProgressResponse;

        setLastSavedAt(data.draft?.last_saved_at ?? new Date().toISOString());

        if (data.draft) {
          writeDraftBackup(formCode, data.draft, draftJourneyKey);
        }

        setSaveError(null);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to save progress";

        if (error instanceof Error && error.name === "AbortError") {
          setSaveError(null);
          console.warn("Autosave timeout; will retry on next change");
        } else {
          setSaveError(message);
          console.error("Autosave failed:", error);
          showToast(`Auto-save failed: ${message}`, "error");
        }
      } finally {
        setIsAutoSaving(false);
      }
    }, 700);

    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [
    draftLoaded,
    user,
    formCode,
    isSessionValid,
    showToast,
    formData,
    currentStep,
    currentQuestionIndex,
    view,
    progressiveSubQuestionIndices,
    draftStatus,
    draftJourneyKey,
  ]);

  const finalizeDraft = useCallback(async () => {
    if (!user) return;

    setDraftStatus("completed");

    try {
      const { controller, timeoutId } = createAbortController(15000); // 15s timeout for finalize

      const res = await fetch(`/api/visa-forms/${formCode}/progress`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payload: formData,
          current_step: currentStep,
          current_question_index: currentQuestionIndex,
          view_mode: "review",
          progressive_sub_question_indices: progressiveSubQuestionIndices,
          journey_key: draftJourneyKey,
          config_version: "v1",
          completed: true,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!res.ok) {
        throw new Error(`Failed to mark form as complete: ${res.status}`);
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        console.warn("Form completion timeout - may retry");
      } else {
        console.error("Draft finalization failed:", error);
        showToast("Form completion status may not have been saved", "error");
      }
    } finally {
      clearDraftBackup(formCode, draftJourneyKey);

      // Save completed form data back to central profile (auto-fill for other tools)
      if (userProfile) {
        try {
          const profileDelta = mapFormToProfile(
            formData,
            userProfile,
            getFormFieldOverrides(formCode)
          );
          if (Object.keys(profileDelta).length > 0) {
            updateProfile(profileDelta, { silent: true });
          }
        } catch (e) {
          console.warn("[MultiStepForm] Profile save-back failed:", e);
        }
      }
    }
  }, [
    user,
    formCode,
    showToast,
    formData,
    currentStep,
    currentQuestionIndex,
    progressiveSubQuestionIndices,
    draftJourneyKey,
    userProfile,
    updateProfile,
  ]);

  const handleNext = () => {
    if (isNavigating) return; // ← Rate limiting
    setNavigationDirection("next");

    // If user is locked out, check if warning needs to be displayed after every 10 questions
    // if (isFreePreview) {
    //   let nextField = null;
    //   if (currentQuestionIndex < visibleFields.length - 1) {
    //     nextField = visibleFields[currentQuestionIndex + 1];
    //   } else if (currentStep < totalSteps) {
    //     const nextSection = sections[currentStep];
    //     if (nextSection) {
    //       const nextVisible = nextSection.fields.filter(
    //         (f) => !f.condition || f.condition(formData)
    //       );
    //       nextField = nextVisible[0];
    //     }
    //   }

    //   const isNextFieldEmpty =
    //     !nextField || !formData[nextField.key] || formData[nextField.key].trim() === "";

    //   if (filledFieldsCount >= 15 && isNextFieldEmpty) {
    //     showToast(
    //       "Free Preview: You've reached the 15-question limit. Redirecting to review page...",
    //       "info",
    //       { duration: 6000 }
    //     );
    //     setView("review");
    //     return;
    //   }
    // }

    const currentField = visibleFields[currentQuestionIndex];
    if (currentField) {
      const minSubCount = currentField.type === "hidden" ? 0 : -1;
      const currentSubCount = progressiveSubQuestionIndices[currentField.key] ?? minSubCount;
      const applicableSubQuestions = (currentField.subQuestions || []).filter(
        (subQ) => !subQ.condition || subQ.condition(formData)
      );

      // Block Next while a field on this card has a format error (exact digit
      // counts, phone, passport, dates), and move the cursor to the first one.
      const onCard = [
        ...(currentField.type !== "hidden" ? [currentField] : []),
        ...applicableSubQuestions.slice(0, currentSubCount + 1),
      ];
      const invalid = onCard.find((f) => validateFieldValue(f, formData[f.key]));
      if (invalid) {
        setShowFieldErrors(true);
        showToast("Please fix the highlighted answer before continuing.", "error");
        requestAnimationFrame(() => {
          const el = document.getElementById(`field-${invalid.key}`);
          el?.scrollIntoView({ behavior: "smooth", block: "center" });
          (el as HTMLInputElement | null)?.focus();
        });
        return;
      }
      setShowFieldErrors(false);

      // Handle sub-questions (including conditional ones)
      if (
        applicableSubQuestions.length > 0 &&
        currentSubCount < applicableSubQuestions.length - 1
      ) {
        setProgressiveSubQuestionIndices((prev) => ({
          ...prev,
          [currentField.key]: currentSubCount + 1,
        }));
        return;
      }
    }

    // Free-preview boundary — checked only once the current card's sub-questions
    // are done, and triggered by flow POSITION (at/past the anchor card) as well
    // as by full completion, so optional blanks (e.g. an empty middle name)
    // can't keep the preview open indefinitely.
    if (isFreePreview) {
      let nextField = null;
      if (currentQuestionIndex < visibleFields.length - 1) {
        nextField = visibleFields[currentQuestionIndex + 1];
      } else if (currentStep < totalSteps) {
        const nextSection = sections[currentStep];
        if (nextSection) {
          const nextVisible = nextSection.fields.filter(
            (f) => !f.condition || f.condition(formData)
          );
          nextField = nextVisible[0];
        }
      }

      const isNextFieldEmpty = !fieldHasAnswer(nextField, formData);

      if ((hasReachedLimit || atOrPastAnchor(currentField?.key)) && isNextFieldEmpty) {
        showToast("Demo limit reached — redirecting you to the review page...", "info", {
          duration: 6000,
        });
        setView("review");
        return;
      }
    }

    if (currentQuestionIndex < visibleFields.length - 1) {
      // Move to next field
      const nextIndex = currentQuestionIndex + 1;
      setCurrentQuestionIndex(nextIndex);

      // Initialize sub-question index for the new field if it has subQuestions
      const nextField = visibleFields[nextIndex];
      if (nextField?.subQuestions && nextField.subQuestions.length > 0) {
        const hasNonConditionalSubQ = nextField.subQuestions.some(
          (subQ) => !subQ.condition || subQ.condition(formData)
        );
        if (hasNonConditionalSubQ) {
          setProgressiveSubQuestionIndices((prev) => ({
            ...prev,
            [nextField.key]: 0,
          }));
        }
      }
    } else {
      if (currentStep < totalSteps) {
        setCurrentStep(currentStep + 1);
        setProgressiveSubQuestionIndices({});
      } else {
        setView("review");
      }
    }

    // Save current step data back to central profile (real-time sync for other tools)
    if (userProfile) {
      try {
        const profileDelta = mapFormToProfile(
          formData,
          userProfile,
          getFormFieldOverrides(formCode)
        );
        if (Object.keys(profileDelta).length > 0) {
          updateProfile(profileDelta, { silent: true });
        }
      } catch (e) {
        console.warn("[MultiStepForm] Profile save-back failed:", e);
      }
    }

    // Debounce navigation
    setIsNavigating(true);
    setTimeout(() => setIsNavigating(false), 100);
  };

  const handlePrevious = () => {
    setNavigationDirection("prev");
    setShowFieldErrors(false);
    const currentField = visibleFields[currentQuestionIndex];
    if (currentField) {
      const minSubCount = currentField.type === "hidden" ? 0 : -1;
      const currentSubCount = progressiveSubQuestionIndices[currentField.key] ?? minSubCount;
      if (currentSubCount > minSubCount) {
        // Hide last shown sub-question
        setProgressiveSubQuestionIndices((prev) => ({
          ...prev,
          [currentField.key]: Math.max(minSubCount, currentSubCount - 1),
        }));
        return;
      }
    }

    if (currentQuestionIndex > 0) {
      const prevIndex = currentQuestionIndex - 1;

      // Journey I-130: relationship is auto-seeded and skipped — never navigate back to it.
      const isLockedRelationshipCard =
        isJourney &&
        formCode === "i130" &&
        prevIndex === 0 &&
        currentStep === 1 &&
        visibleFields[0]?.key === "relationship" &&
        !!formData.relationship &&
        // F-4 shows the card (pre-filled follow-ups), so the user can go back to it.
        formData.relationship !== "BrotherSister";

      if (isLockedRelationshipCard) {
        // Already at the first meaningful question — go back to section intro or
        // previous step instead of showing the locked relationship card.
        if (cameFromIntro) {
          setShowSectionIntro(true);
          setIntroVisible(true);
          setCameFromIntro(false);
        }
        return;
      }

      const prevField = visibleFields[prevIndex];
      if (prevField?.subQuestions && prevField.subQuestions.length > 0) {
        const applicablePrev = prevField.subQuestions.filter(
          (subQ) => !subQ.condition || subQ.condition(formData)
        );
        setProgressiveSubQuestionIndices((prev) => ({
          ...prev,
          [prevField.key]: Math.max(0, applicablePrev.length - 1),
        }));
      }
      setCurrentQuestionIndex(prevIndex);
    } else if (currentStep > 1) {
      if (currentQuestionIndex === 0 && cameFromIntro) {
        // User just entered section → go back to intro of SAME section
        setShowSectionIntro(true);
        setIntroVisible(true);
        setCameFromIntro(false);
        return;
      }

      // normal behavior (go to previous section LAST question)
      const prevStep = currentStep - 1;
      setCurrentStep(prevStep);
      setProgressiveSubQuestionIndices({});

      const prevSection = sections[prevStep - 1];
      const prevVisible = prevSection.fields.filter(
        (field) => !field.condition || field.condition(formData)
      );

      const targetIdx = Math.max(0, prevVisible.length - 1);
      const prevField = prevVisible[targetIdx];
      if (prevField?.subQuestions && prevField.subQuestions.length > 0) {
        const applicablePrev = prevField.subQuestions.filter(
          (subQ) => !subQ.condition || subQ.condition(formData)
        );
        setProgressiveSubQuestionIndices((prev) => ({
          ...prev,
          [prevField.key]: Math.max(0, applicablePrev.length - 1),
        }));
      }

      setCurrentQuestionIndex(targetIdx);
    }
  };

  const toggleSectionExpanded = useCallback((title: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });
  }, []);

  const handleJumpToQuestion = useCallback(
    (stepIdx: number, questionIdx: number) => {
      const targetSection = sections[stepIdx];
      const targetField = targetSection?.fields.filter(
        (f) => !f.condition || f.condition(formData)
      )[questionIdx];

      const isTargetEmpty = !fieldHasAnswer(targetField, formData);

      if (isFreePreview && isTargetEmpty && (hasReachedLimit || pastAnchor(targetField?.key))) {
        showToast(
          isJourney
            ? "Demo limit reached. Upgrade to Premium or Executive to answer more questions."
            : "Demo limit reached. Unlock this form with credits to answer more questions.",
          "info",
          { duration: 5000 }
        );
        setView("review");
        return;
      }
      const targetStep = stepIdx + 1;
      if (currentStep === targetStep) {
        setCurrentQuestionIndex(questionIdx);
      } else {
        jumpTargetQuestionIndexRef.current = questionIdx;
        setCurrentStep(targetStep);
      }
      setView("form");
      setIsDrawerOpen(false);
    },
    [
      isJourney,
      isFreePreview,
      hasReachedLimit,
      pastAnchor,
      limit,
      sections,
      formData,
      currentStep,
      showToast,
    ]
  );

  const handleGoToStep = useCallback(
    (step: number) => {
      const targetSection = sections[step - 1];
      const hasAnyAnswered = targetSection?.fields.some(
        (f) => formData[f.key] && formData[f.key].trim() !== ""
      );

      if (isFreePreview && !hasAnyAnswered && (hasReachedLimit || stepPastAnchor(step - 1))) {
        showToast(
          isJourney
            ? "Demo limit reached. Upgrade to Premium or Executive to access new sections."
            : "Demo limit reached. Unlock this form with credits to access new sections.",
          "info",
          { duration: 5000 }
        );
        setView("review");
        return;
      }
      setCurrentStep(step);
      setView("form");
    },
    [
      isJourney,
      isFreePreview,
      hasReachedLimit,
      stepPastAnchor,
      limit,
      sections,
      formData,
      showToast,
    ]
  );

  const handleEditStep = useCallback(
    (step: number, fieldKey?: string) => {
      if (!fieldKey) {
        setCurrentStep(step);
        setView("form");
        return;
      }

      const stepIdx = step - 1;
      const targetSection = sections[stepIdx];
      const visibleSectionFields =
        targetSection?.fields.filter((f) => !f.condition || f.condition(formData)) ?? [];

      const containsKey = (field: ConfigField, key: string): boolean =>
        field.key === key ||
        (field.subQuestions ?? []).some((sub) => containsKey(sub as ConfigField, key));

      const questionIdx = visibleSectionFields.findIndex((f) => containsKey(f, fieldKey));
      if (questionIdx >= 0) {
        const targetCard = visibleSectionFields[questionIdx];
        if (targetCard.key !== fieldKey && targetCard.subQuestions?.length) {
          const applicableSubs = targetCard.subQuestions.filter(
            (subQ) => !subQ.condition || subQ.condition(formData)
          );
          const subIdx = applicableSubs.findIndex((subQ) =>
            containsKey(subQ as ConfigField, fieldKey)
          );
          if (subIdx >= 0) {
            setProgressiveSubQuestionIndices((prev) => ({
              ...prev,
              [targetCard.key]: Math.max(prev[targetCard.key] ?? 0, subIdx),
            }));
          }
        }

        handleJumpToQuestion(stepIdx, questionIdx);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const el = document.getElementById(`field-${fieldKey}`);
            el?.scrollIntoView({ behavior: "smooth", block: "center" });
            (el as HTMLInputElement | null)?.focus();
          });
        });
        return;
      }

      setCurrentStep(step);
      setView("form");
    },
    [sections, formData, handleJumpToQuestion]
  );

  // Get intro message from config
  const getSectionIntroMessage = useCallback(
    (sectionTitle: string) => {
      const configMessages = config?.sectionIntroMessages;
      if (configMessages && configMessages[sectionTitle]) {
        return configMessages[sectionTitle];
      }
      // Fallback generic message
      return {
        greeting: `Moving to ${sectionTitle.replace(/^\d+\.\s*/, "")}`,
        message: "Please answer the following questions carefully.",
      };
    },
    [config]
  );

  const buildPdfPayload = useCallback((): Record<string, string | undefined> => {
    if (!config) return {};

    const payload: Record<string, string | undefined> = {};

    const processField = (field: ConfigField) => {
      if (field.condition && !field.condition(formData)) {
        return;
      }

      const value = formData[field.key];
      if (value || (field.type === "checkbox" && field.options)) {
        if (field.type === "radio" && field.options) {
          const selected = field.options.find(
            (opt: { value: string; pdfKey?: string }) => opt.value === value
          );
          if (selected && selected.pdfKey) {
            payload[selected.pdfKey] = "Yes";
            field.options
              .filter((opt: { value: string; pdfKey?: string }) => opt.value !== value)
              .forEach((opt: { value: string; pdfKey?: string }) => {
                if (opt.pdfKey) {
                  payload[opt.pdfKey] = "Off";
                }
              });
          }
        } else if (field.type === "checkbox") {
          if (field.options) {
            field.options.forEach((opt: { value: string; pdfKey?: string }) => {
              const name = opt.pdfKey || opt.value;
              const optVal = formData[name];
              const isChecked = optVal === "Yes" || String(optVal) === "true" || optVal === "on";
              if (opt.pdfKey) {
                payload[opt.pdfKey] = isChecked ? "Yes" : "Off";
              }
            });
          } else {
            const isChecked = value === "Yes" || String(value) === "true" || value === "on";
            const pdfKey = field.pdfKey as string | undefined;
            if (pdfKey) {
              payload[pdfKey] = isChecked ? "Yes" : "Off";
            }
          }
        } else {
          const pdfKey = field.pdfKey as string | undefined;
          if (pdfKey) {
            payload[pdfKey] = value;
          }
        }
      }

      if (field.subQuestions) {
        field.subQuestions.forEach((subQ) => {
          processField(subQ as unknown as ConfigField);
        });
      }
    };

    config.formFields.forEach((field: ConfigField) => {
      processField(field);
    });

    // Add dynamic overflow handling for additional entries (e.g. addresses, spouses)
    const additionalBlocks: Array<{
      page_number: string;
      part_number: string;
      item_number: string;
      info: string;
    }> = [];

    if (config.overflowFields) {
      config.overflowFields.forEach((overConfig) => {
        const count = Number(formData[overConfig.countKey]) || 0;
        const maxIdx = overConfig.maxIndex ?? count + 1;
        for (let i = overConfig.startIndex; i <= count + 1; i++) {
          if (i > maxIdx) break;

          const keyPrefix = `${overConfig.prefix}_${i}_`;
          const isAnyFieldFilled = overConfig.fields.some((f) => {
            const val = formData[`${keyPrefix}${f.suffix}`];
            return val && val.trim() !== "";
          });

          if (isAnyFieldFilled) {
            const infoString = overConfig.formatInfo(i, formData);
            additionalBlocks.push({
              page_number: overConfig.pageNumber,
              part_number: overConfig.partNumber,
              item_number: overConfig.itemNumber,
              info: infoString,
            });
          }
        }
      });
    }

    if (additionalBlocks.length > 0) {
      payload.additional_info_blocks = JSON.stringify(additionalBlocks);
    }

    return payload;
  }, [config, formData]);

  // Every PDF goes through the server route, which decides full vs page 1 from
  // the user's real entitlement (journey plan, or the standalone wallet unlock).
  const requestFilledPdf = useCallback(
    (payload: Record<string, string | undefined>, signal: AbortSignal) =>
      fetch(`/api/visa-forms/${formCode}/pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          data: payload,
          ...(isJourney
            ? {
                scope: "journey",
                journeyId: journeyContext?.backendId || journeyContext?.journeySlug,
                journeyCategory: journeyContext?.journeyCategory,
                candidateId: journeyContext?.candidateId,
              }
            : { scope: "standalone" }),
        }),
        signal,
      }),
    [formCode, isJourney, journeyContext]
  );

  const handlePreviewPDF = async () => {
    const payload = buildPdfPayload();
    const apiUrl = `/api/visa-forms/${formCode}/pdf`;
    const { controller, timeoutId } = createAbortController(60000); // 60s timeout for preview

    // Open the tab synchronously inside the click gesture. Mobile browsers block
    // a window.open() that runs after an await (the gesture has expired by then),
    // which is why preview worked on desktop but was blocked on mobile. Note: we
    // deliberately do NOT pass "noopener" here, otherwise open() returns null and
    // we lose the handle we need to redirect once the PDF is ready.
    const previewWindow = window.open("", "_blank");

    setIsPreviewing(true);
    try {
      const res = await requestFilledPdf(payload, controller.signal);

      clearTimeout(timeoutId);

      if (!res.ok) {
        if (previewWindow) previewWindow.close();
        throw new Error(`${await res.text()} (Endpoint: ${apiUrl})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);

      if (previewWindow) {
        // Tab opened successfully in the gesture: point it at the PDF.
        previewWindow.location.href = url;
      } else {
        // Popup was blocked even synchronously: fall back to same-tab open.
        window.location.href = url;
      }
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      if (previewWindow) previewWindow.close();
      console.error("Preview error:", err);
      if (err instanceof Error && err.name === "AbortError") {
        showToast("Preview timed out. Server may be slow.", "error");
      } else {
        showToast(
          err instanceof Error ? err.message : "Preview failed. Please check console.",
          "error"
        );
      }
    } finally {
      setIsPreviewing(false);
      controller.abort();
    }
  };

  const handleDownloadPDF = async () => {
    const payload = buildPdfPayload();
    const apiUrl = `/api/visa-forms/${formCode}/pdf`;
    const { controller, timeoutId } = createAbortController(60000); // 60s timeout for download

    setIsDownloading(true);
    try {
      const res = await requestFilledPdf(payload, controller.signal);

      clearTimeout(timeoutId);

      if (!res.ok) throw new Error(`${await res.text()} (Endpoint: ${apiUrl})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${formCode.toUpperCase()}-filled.pdf`;
      a.click();
      await finalizeDraft();
      URL.revokeObjectURL(url);
      showToast("PDF downloaded successfully!", "success");
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      console.error("Download error:", err);
      if (err instanceof Error && err.name === "AbortError") {
        showToast("Download timed out. Server may be slow.", "error");
      } else {
        showToast(
          err instanceof Error ? err.message : "Download failed. Please check console.",
          "error"
        );
      }
    } finally {
      setIsDownloading(false);
      controller.abort();
    }
  };

  const handleSaveToVault = useCallback(async () => {
    if (!user) {
      showToast("Please login to save to the Document Vault", "error");
      return;
    }
    const docDefId = FORM_ID_MAPPING[formCode.toLowerCase()];
    if (!docDefId) {
      showToast(`This form (${formCode}) cannot be saved to the vault automatically yet.`, "error");
      return;
    }
    const payload = buildPdfPayload();
    const apiUrl = `/api/visa-forms/${formCode}/pdf`;
    const { controller, timeoutId } = createAbortController(90000); // 90s timeout for full vault save

    setIsSavingToVault(true);
    try {
      const res = await requestFilledPdf(payload, controller.signal);

      clearTimeout(timeoutId);

      if (!res.ok) throw new Error(`${await res.text()} (Endpoint: ${apiUrl})`);
      // Never store a page-1 demo in the vault as if it were the whole form.
      if (res.headers.get("X-Pdf-Scope") !== "full") {
        throw new Error("Saving the full form needs Smart Form Filler access.");
      }
      const blob = await res.blob();

      const file = new File([blob], `${formCode.toUpperCase()}-auto-filled.pdf`, {
        type: "application/pdf",
      });

      const formDataUpload = new FormData();
      formDataUpload.append("file", file);
      formDataUpload.append("documentDefId", docDefId);

      let role: DocumentRole = "PETITIONER";
      if (
        formCode.toLowerCase() === "i130a" ||
        formCode.toLowerCase() === "ds260" ||
        formCode.toLowerCase() === "i693"
      ) {
        role = "BENEFICIARY";
      } else if (formCode.toLowerCase() === "i864a") {
        role = "HOUSEHOLD_MEMBER";
      }

      formDataUpload.append("role", role);
      formDataUpload.append("caseId", vaultConfig?.caseId || "CASE");
      if (draftJourneyKey && draftJourneyKey !== "global") {
        formDataUpload.append("journeyId", draftJourneyKey);
      }

      let personName = "Unknown";
      if (role === "PETITIONER") {
        personName = vaultConfig?.petitionerName || userProfile?.full_name || "Petitioner";
      } else if (role === "BENEFICIARY") {
        personName = activeCandidate?.fullName || vaultConfig?.beneficiaryName || "Beneficiary";
      } else if (role === "HOUSEHOLD_MEMBER") {
        personName = vaultConfig?.jointSponsorName || "Household Member";
      }
      formDataUpload.append("personName", personName);
      const isCompleted = currentStep === totalSteps;
      formDataUpload.append(
        "notes",
        `Automatically generated via ${config?.formTitle || formCode} tool (${isCompleted ? "Completed" : `Progress: ${currentStep}/${totalSteps}`}).`
      );

      const uploadRes = await fetch("/api/documents/upload", {
        method: "POST",
        body: formDataUpload,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!uploadRes.ok) {
        const errorData = await uploadRes.json();
        throw new Error(errorData.error || "Upload failed");
      }

      showToast("Successfully saved to Document Vault!", "success");
      await finalizeDraft();
      if (reloadDocuments) await reloadDocuments();
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      console.error("Save to vault error:", err);
      if (err instanceof Error && err.name === "AbortError") {
        showToast(msg(E.DASH_VAULT_SAVE_FAILED), "error");
      } else {
        showToast(err instanceof Error ? err.message : msg(E.DASH_VAULT_SAVE_FAILED), "error");
      }
    } finally {
      setIsSavingToVault(false);
      controller.abort();
    }
  }, [
    user,
    vaultConfig,
    formCode,
    buildPdfPayload,
    requestFilledPdf,
    config?.formTitle,
    reloadDocuments,
    showToast,
    finalizeDraft,
  ]);

  /* Sidebar (desktop) */
  // Memoize section status calculations to avoid heavy computation during renders
  const sectionStats = useMemo(() => {
    return sections.map((section) => {
      const visibleSectionFields = section.fields.filter(
        (field) => !field.condition || field.condition(formData)
      );

      const answeredCount = visibleSectionFields.filter((field) => {
        if (field.type === "checkbox" && field.options) {
          return field.options.some((opt) => formData[opt.pdfKey || opt.value] === "Yes");
        }
        const value = formData[field.key];
        return value && value.trim() !== "";
      }).length;

      const totalCount = visibleSectionFields.length;
      const isCompleted = totalCount > 0 && answeredCount === totalCount;

      return {
        visibleSectionFields,
        answeredCount,
        totalCount,
        isCompleted,
      };
    });
  }, [sections, formData]);

  /* Sidebar (desktop) */
  const renderSectionList = useCallback(
    ({
      onPick,
      showLabels = !isSidebarCollapsed,
    }: {
      onPick?: () => void;
      showLabels?: boolean;
    }) => (
      <div className="space-y-1.5">
        {sections.map((section, idx) => {
          const stepNum = idx + 1;
          const label = section.title.replace(/^\d+\.\s*/, "");
          const isActive = view === "form" && currentStep === stepNum;

          const stats = sectionStats[idx] || {
            visibleSectionFields: [],
            answeredCount: 0,
            totalCount: 0,
            isCompleted: false,
          };
          const { visibleSectionFields, answeredCount, totalCount, isCompleted } = stats;

          const isSkipped =
            stepNum < currentStep && answeredCount > 0 && answeredCount < totalCount;

          const isUnansweredSkipped = stepNum < currentStep && answeredCount === 0;

          const isDone = isCompleted;
          const isExpanded = expandedSections.has(section.title);

          return (
            <motion.div
              key={section.title}
              whileHover={{ x: isSidebarCollapsed ? 0 : 2 }}
              className="group relative w-full cursor-pointer rounded-xl text-left transition-colors"
              style={{
                backgroundColor:
                  isActive && !isSidebarCollapsed ? "var(--rahvana-primary-pale)" : "transparent",
                boxShadow:
                  isActive && !isSidebarCollapsed
                    ? "inset 0 0 0 1px rgba(13, 115, 119, 0.1)"
                    : "inset 0 0 0 1px transparent",
              }}
              onClick={() => {
                handleGoToStep(stepNum);
                onPick?.();
              }}
            >
              <div className="flex items-center gap-3 px-3 py-2.5">
                <div
                  className="flex shrink-0 items-center justify-center rounded-lg text-xs font-bold transition-all"
                  style={{
                    width: 32,
                    height: 32,
                    background: isDone
                      ? "linear-gradient(135deg, var(--rahvana-primary) 0%, var(--rahvana-primary-light) 100%)"
                      : isActive
                        ? "linear-gradient(135deg, var(--rahvana-primary) 0%, var(--rahvana-primary-light) 100%)"
                        : "var(--rahvana-primary-pale)",
                    color: isDone || isActive ? "#fff" : "var(--brand-text)",
                    boxShadow:
                      isActive || isDone ? "0 4px 10px -2px rgba(13, 115, 119, 0.4)" : "none",
                  }}
                >
                  {isDone ? <Check className="h-4 w-4" strokeWidth={3} /> : stepNum}
                </div>

                {showLabels && (
                  <div className="min-w-0 flex-1">
                    <p
                      className="truncate text-sm font-semibold"
                      style={{
                        color: isActive ? "var(--brand-text)" : "var(--text-default)",
                      }}
                    >
                      {label}
                    </p>
                    <p className="truncate text-[11px]">
                      {isCompleted ? (
                        <span className="text-success font-medium">✓ Completed</span>
                      ) : isSkipped || isUnansweredSkipped ? (
                        <span className="text-warning font-medium">Skipped</span>
                      ) : isActive ? (
                        <span className="text-info font-medium">In Progress</span>
                      ) : (
                        ""
                      )}
                    </p>
                  </div>
                )}

                {showLabels && (
                  <motion.button
                    animate={{
                      rotate: isExpanded ? 180 : 0,
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSectionExpanded(section.title);
                    }}
                    className="hover:bg-rahvana-primary/15 shrink-0 rounded p-1 transition-colors"
                    style={{ color: "var(--brand-text)" }}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </motion.button>
                )}
              </div>

              {/* Expanded questions list */}
              <AnimatePresence>
                {isExpanded && !isSidebarCollapsed && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="border-rahvana-primary-pale bg-surface space-y-1 border-t px-3 py-2">
                      {visibleSectionFields.map((field, vIdx) => {
                        // Remove numbering from label
                        const cleanLabel = field.label.replace(/^\d+[a-z]?\.\s*/, "");
                        const fieldAnswered =
                          field.type === "checkbox" && field.options
                            ? field.options.some(
                                (opt) => formData[opt.pdfKey || opt.value] === "Yes"
                              )
                            : formData[field.key] && formData[field.key] !== "";
                        const isActiveQuestion =
                          isActive && visibleFields[currentQuestionIndex]?.key === field.key;

                        return (
                          <motion.button
                            key={field.key}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            whileHover={{ x: 2 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleJumpToQuestion(idx, vIdx);
                            }}
                            className={`group flex w-full items-center gap-2 rounded p-2 text-left text-xs transition-colors ${
                              isActiveQuestion
                                ? "bg-rahvana-primary/10 pl-1.5 font-semibold"
                                : "hover:bg-rahvana-primary-pale"
                            }`}
                            style={{
                              color: isActiveQuestion
                                ? "var(--brand-text)"
                                : fieldAnswered
                                  ? "var(--brand-text)"
                                  : "var(--text-subtle)",
                            }}
                          >
                            {fieldAnswered && (
                              <Check className="h-3 w-3" style={{ color: "var(--brand-text)" }} />
                            )}
                            <span className="line-clamp-1 truncate">
                              {cleanLabel.substring(0, 35)}
                              {cleanLabel.length > 35 ? "..." : ""}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}

        <div className="mt-2 border-t pt-2" style={{ borderColor: "var(--rahvana-primary-pale)" }}>
          <motion.div
            whileHover={{ x: isSidebarCollapsed ? 0 : 2 }}
            className="group relative w-full cursor-pointer rounded-xl text-left transition-colors"
            style={{
              backgroundColor:
                view === "review" && !isSidebarCollapsed
                  ? "var(--rahvana-primary-pale)"
                  : "transparent",
              boxShadow:
                view === "review" && !isSidebarCollapsed
                  ? "inset 0 0 0 1px rgba(13, 115, 119, 0.1)"
                  : "inset 0 0 0 1px transparent",
            }}
            onClick={() => {
              setView("review");
              onPick?.();
            }}
          >
            <div className="flex items-center gap-3 px-3 py-2.5">
              <div
                className="flex shrink-0 items-center justify-center rounded-lg text-xs font-bold transition-all"
                style={{
                  width: 32,
                  height: 32,
                  background:
                    view === "review" ? "var(--rahvana-primary)" : "var(--rahvana-primary-pale)",
                  color: view === "review" ? "#ffffff" : "var(--brand-text)",
                }}
              >
                <FileText className="h-4 w-4" />
              </div>
              {showLabels && (
                <div className="min-w-0 flex-1">
                  <p
                    className="truncate text-sm font-semibold"
                    style={{
                      color: view === "review" ? "var(--brand-text)" : "var(--text-strong)",
                    }}
                  >
                    Review &amp; Submit
                  </p>
                  <p className="text-subtle text-xs">Check answers &amp; download</p>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    ),
    [
      sections,
      view,
      currentStep,
      isSidebarCollapsed,
      expandedSections,
      formData,
      handleGoToStep,
      toggleSectionExpanded,
      handleJumpToQuestion,
      sectionStats,
      visibleFields,
      currentQuestionIndex,
    ]
  );

  // Show loading state until ready
  if (!isReady || (user && !draftLoaded)) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-4">
        <Loader size="lg" />
        <p className="text-brand-text mt-2 text-sm font-medium">
          {user && !draftLoaded
            ? `Restoring your draft for ${formCode.toUpperCase()}...`
            : `Loading ${formCode.toUpperCase()} Form...`}
        </p>
      </div>
    );
  }

  if (!config) {
    return (
      <div className="bg-surface flex min-h-screen items-center justify-center">
        <div className="border-danger/25 bg-danger-soft max-w-md rounded-2xl border p-10 text-center shadow-sm">
          <h2 className="text-danger mb-3 text-2xl font-bold">Form Not Found</h2>
          <p className="text-danger">
            Sorry, the form &quot;<strong>{formCode.toUpperCase()}</strong>
            &quot; is not available yet.
          </p>
          <p className="text-subtle mt-4 text-sm">Available: I-130, I-130A, I-864, DS-260</p>
        </div>
      </div>
    );
  }

  if (totalSteps === 0) {
    return <div className="text-subtle py-20 text-center">No questions in this form.</div>;
  }

  return (
    <div
      className={`flex w-full flex-col ${isEmbedded ? "min-h-[calc(100vh-160px)]" : "min-h-screen"}`}
      style={{ backgroundColor: "var(--surface)" }}
    >
      {/* Sticky Header */}
      {shouldShowHeader && (
        <Header
          formTitle={config.formTitle}
          formSubtitle={config.formSubtitle}
          onOpenMenu={() => setIsDrawerOpen(true)}
          showMenu={view === "form"}
          isAutoSaving={isAutoSaving}
          lastSavedAt={lastSavedAt}
          activeCandidate={activeCandidate}
          candidates={candidates}
          onSelectCandidate={(id) => setActiveCandidateId(id)}
          isMultiCandidate={isMultiCandidate}
          isStandalone={!isJourney}
          isEmbedded={isEmbedded}
          onClose={onClose}
          applicantLabel={
            normalizedApplicantId
              ? `${activeApplicantRecord?.fullName || (normalizedApplicantId === "principal" ? "Principal Applicant" : normalizedApplicantId)}${activeApplicantRecord?.relation ? ` (${activeApplicantRecord.relation})` : ""}`
              : null
          }
        />
      )}

      {/* Mobile Bottom Tray */}
      <MobileBottomSheet
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        title="Navigation"
      >
        {renderSectionList({
          onPick: () => setIsDrawerOpen(false),
          showLabels: true,
        })}
      </MobileBottomSheet>

      {/* Main Layout - Centered Content */}
      <div className="flex min-h-0 flex-1 items-stretch justify-center gap-6 px-4 py-0 md:px-8">
        {/* Desktop Sidebar (stays within header/footer zone) */}
        {view === "form" && (
          <motion.div
            initial={false}
            animate={{
              width: isSidebarCollapsed ? 24 : 325,
            }}
            transition={{ type: "spring", damping: 28, stiffness: 240 }}
            className="-ml-4 hidden shrink-0 md:-ml-8 lg:block"
          >
            <aside
              className={`sticky ${shouldShowHeader ? "top-16 mt-12" : "top-2 mt-2"} h-[calc(100vh-280px)] w-full overflow-hidden`}
              aria-hidden={false}
            >
              <div
                className={[
                  "custom-scrollbar relative flex h-full flex-col overflow-hidden",
                  isSidebarCollapsed ? "" : "rounded-r-2xl border border-l-0 p-4",
                ].join(" ")}
                style={{
                  backgroundColor: isSidebarCollapsed
                    ? "transparent"
                    : "color-mix(in srgb, var(--surface-raised) 97%, transparent)",
                  borderColor: isSidebarCollapsed ? "transparent" : "var(--rahvana-primary-pale)",
                  backdropFilter: isSidebarCollapsed ? "none" : "blur(10px)",
                  boxShadow: isSidebarCollapsed
                    ? "none"
                    : "4px 0 24px -8px rgba(13, 115, 119, 0.15)",
                }}
              >
                {!isSidebarCollapsed && (
                  <>
                    {/* Header Row */}
                    <div className="mb-4 flex items-center justify-between px-1">
                      <h3
                        className="text-[11px] font-bold tracking-[0.14em] uppercase"
                        style={{ color: "var(--brand-text)" }}
                      >
                        Sections
                      </h3>
                    </div>

                    {/* Content */}
                    <div className="custom-scrollbar flex-1 overflow-y-auto pr-1">
                      {renderSectionList({})}
                    </div>
                  </>
                )}

                <motion.button
                  onClick={() => setIsSidebarCollapsed((prev) => !prev)}
                  className="absolute top-1/2 -right-2 z-50 -translate-y-1/2"
                  style={{
                    width: 28,
                    height: 64,
                    background: "var(--rahvana-primary)",
                    color: "#fff",
                    borderTopRightRadius: 12,
                    borderBottomRightRadius: 12,
                    boxShadow: "2px 2px 10px rgba(0,0,0,0.2)",
                  }}
                >
                  {isSidebarCollapsed ? <ChevronRight /> : <ChevronLeft />}
                </motion.button>
              </div>
            </aside>
          </motion.div>
        )}

        {/* Right Content Area */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div
            className={`flex w-full flex-1 items-start justify-center ${shouldShowHeader ? "py-6" : "pt-2 pb-6"}`}
          >
            <div className="w-full max-w-2xl px-4 md:px-0">
              {view === "form" && currentSection && (
                <>
                  {/* Section Intro Card */}
                  <AnimatePresence mode="wait">
                    {showSectionIntro && introVisible && (
                      <motion.div
                        key="intro-card"
                        initial={{ opacity: 0, y: 30, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.4, ease: "easeOut" }}
                        className="flex min-h-[60vh] items-center justify-center px-4"
                      >
                        <div className="w-full max-w-2xl">
                          <div className="border-rahvana-primary-light bg-surface-raised rounded-2xl border-2 p-8 shadow-xl md:p-10">
                            {/* Top Label */}
                            <p className="bg-surface-raised/10 text-rahvana-primary-light dark:text-brand-text rounded-full border border-white/20 text-center text-xs font-semibold tracking-[0.2em] uppercase sm:text-sm">
                              Moving on to {currentSection?.title || "Next Section"}
                            </p>

                            {/* Greeting */}
                            {/* <h3 className="mt-4 text-lg font-semibold text-strong">
            {getSectionIntroMessage(currentSection.title).greeting}
          </h3> */}

                            {/* Message */}
                            <p className="text-subtle mt-2 text-center text-xs leading-relaxed font-semibold sm:text-sm">
                              {getSectionIntroMessage(currentSection.title).message}
                            </p>

                            {/* Expandable Tooltip */}
                            <div className="mt-6">
                              <ExpandableTooltip
                                icon={"i"}
                                defaultOpen={false}
                                title="Before you continue"
                                message={`Provide accurate details to ensure faster processing. This information will be used in official forms, so make sure everything is correct. Don't worry-you'll still be able to review and edit everything later.`}
                              />
                            </div>

                            {/* Progress */}
                            <div className="mt-6">
                              <div className="text-subtle mb-2 flex justify-between text-xs">
                                <span>Section Progress</span>
                                <span>
                                  {currentStep}/{totalSteps}
                                </span>
                              </div>
                              <div className="bg-surface-sunken h-2 overflow-hidden rounded-full">
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{
                                    width: `${(currentStep / totalSteps) * 100}%`,
                                  }}
                                  className="from-rahvana-primary to-rahvana-secondary h-full bg-linear-to-r"
                                />
                              </div>
                            </div>

                            {/* CTA */}
                            <motion.button
                              onClick={() => {
                                setIntroVisible(false);
                                setCameFromIntro(true);
                                setTimeout(() => setShowSectionIntro(false), 400);
                              }}
                              whileHover={{ scale: 1.02 }}
                              whileTap={{ scale: 0.98 }}
                              className="mt-8 w-full rounded-xl py-3 font-semibold text-white shadow-md"
                              style={{
                                background:
                                  "linear-gradient(135deg, var(--rahvana-primary) 0%, var(--rahvana-primary-light) 100%)",
                              }}
                            >
                              Continue →
                            </motion.button>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {(!showSectionIntro || !introVisible) && (
                      <motion.div
                        key="form-card"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.3, ease: "easeOut" }}
                        className="space-y-6"
                      >
                        {inheritedInfo?.isInherited && (
                          <motion.div
                            initial={{ opacity: 0, y: -8 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="border-brand/30 from-brand-soft to-success-soft/50 flex items-start justify-between gap-3 rounded-xl border bg-linear-to-r p-3.5 shadow-xs"
                          >
                            <div className="flex items-start gap-2.5">
                              <div className="bg-brand-soft text-brand-text mt-0.5 shrink-0 rounded-lg p-1.5">
                                <FileText className="h-4 w-4" />
                              </div>
                              <div>
                                <p className="text-strong text-xs font-bold">
                                  Smart Pre-Fill Active ({inheritedInfo.count} fields copied)
                                </p>
                                <p className="text-brand-text mt-0.5 text-[11px] leading-relaxed">
                                  Shared petitioner and household answers were automatically
                                  populated from <strong>{inheritedInfo.sourceName}</strong>.
                                  Candidate-distinct details (Name, DOB, Passport #) are marked with
                                  caution badges for individual review.
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setInheritedInfo(null)}
                              className="text-brand-text hover:text-strong hover:bg-brand-soft shrink-0 rounded px-2 py-1 text-xs font-semibold"
                            >
                              Dismiss
                            </button>
                          </motion.div>
                        )}

                        <FormStep
                          stepNumber={currentStep}
                          sectionTitle={currentSection.title}
                          fields={fieldsToRender}
                          allVisibleFields={visibleFields}
                          formData={formData}
                          onInputChange={handleChange}
                          showErrors={showFieldErrors}
                          currentQuestionIndex={currentQuestionIndex}
                          navigationDirection={navigationDirection}
                          progressiveSubQuestionIndices={progressiveSubQuestionIndices}
                          formCode={formCode}
                          activeCandidate={activeCandidate}
                          // The journey's own category decides which relationship the I-130 card offers
                          // (F-4: only Brother or Sister). The candidate's category can be stale.
                          journeyCategory={
                            isJourney ? (journeyContext?.journeyCategory ?? null) : null
                          }
                        />

                        {/* Navigation Buttons */}
                        <div className="border-rahvana-primary-pale mt-10 flex flex-row items-center justify-between gap-3 border-t pt-6">
                          <button
                            onClick={handlePrevious}
                            disabled={currentStep === 1 && currentQuestionIndex === 0}
                            className="hover:border-rahvana-primary dark:hover:border-brand hover:text-brand-text inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm font-medium whitespace-nowrap transition-all disabled:cursor-not-allowed disabled:opacity-40"
                            style={{
                              background: "transparent",
                              color: "var(--text-subtle)",
                              border: "1px solid var(--line)",
                              letterSpacing: "0.01em",
                            }}
                          >
                            ← Back
                          </button>

                          <motion.button
                            whileTap={{ scale: 0.97 }}
                            onClick={handleNext}
                            className="w-full rounded-lg px-6 py-3 text-sm font-semibold text-white transition-all md:px-8"
                            style={{
                              background: "var(--rahvana-primary)",
                              letterSpacing: "0.02em",
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = "var(--rahvana-primary-dark)";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = "var(--rahvana-primary)";
                            }}
                          >
                            {(() => {
                              const isLastField = currentQuestionIndex === visibleFields.length - 1;
                              const isLastStep = currentStep === totalSteps;

                              if (isLastStep && isLastField) {
                                return "Review Answers";
                              }
                              return "Continue →";
                            })()}
                          </motion.button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              )}

              {view === "review" && (
                <div
                  className="animated-border bg-surface-raised -mx-2 rounded-2xl border-2 px-4 py-5 md:-mx-8 md:px-8 md:py-7 lg:-mx-16"
                  style={{
                    boxShadow:
                      "0 1px 3px rgba(0,0,0,0.03), 0 12px 40px -16px rgba(13,115,119,0.12)",
                  }}
                >
                  <ReviewPage
                    formData={formData}
                    sections={sections}
                    onEditStep={handleEditStep}
                    onBackToForm={() => setView("form")}
                    onPreviewPDF={handlePreviewPDF}
                    onDownloadPDF={handleDownloadPDF}
                    onSaveToVault={handleSaveToVault}
                    isPreviewing={isPreviewing}
                    isDownloading={isDownloading}
                    isSavingToVault={isSavingToVault}
                    isFreePreview={isFreePreview}
                    freePreviewLimit={limit}
                    onUpgradeClick={() => setShowUpgradeModal(true)}
                    formCode={formCode}
                    activeCandidate={activeCandidate}
                    prefilledFromName={inheritedInfo?.sourceName}
                    editedKeys={editedKeys}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {saveError && (
        <div className="px-4 pt-1 pb-4 md:px-8">
          <div className="border-danger/25 bg-danger-soft flex items-center gap-2 rounded-lg border px-3 py-2">
            <AlertCircle className="text-danger h-4 w-4 shrink-0" />
            <p className="text-danger text-xs">{saveError}</p>
          </div>
        </div>
      )}

      {/* Progress Footer */}
      {view === "form" && (
        <div className="shrink-0">
          <ProgressFooter
            current={currentStep}
            total={totalSteps}
            progress={progress}
            sections={sections}
          />
        </div>
      )}

      {/* Upgrade Modal Hook */}
      {showUpgradeModal &&
        (formWallet.item ? (
          <CreditLaunchModal
            item={formWallet.item}
            onClose={() => setShowUpgradeModal(false)}
            onLaunched={() => setShowUpgradeModal(false)}
          />
        ) : (
          <UpgradeModal feature="smart_form_filler" onClose={() => setShowUpgradeModal(false)} />
        ))}
    </div>
  );
}
