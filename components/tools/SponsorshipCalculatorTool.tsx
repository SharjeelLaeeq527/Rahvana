"use client";

import React, { useState, useMemo, useCallback } from "react";
import type { ToolModeProps } from "@/types/tool-mode";
import { useResolveToolMode } from "@/lib/hooks/useResolveToolMode";
import { useUserProfile } from "@/app/context/UserProfileContext";
import { usePlan, normalizePlanTier } from "@/app/context/PlanContext";
import type { PlanTier } from "@/lib/entitlements/config";
import { ResultGate } from "@/app/components/entitlements/ResultGate";
import {
  X,
  Shield,
  User,
  Users,
  Plus,
  Home,
  FileText,
  Check,
  ArrowRight,
  ArrowLeft,
  Heart,
  DollarSign,
  UserPlus,
  Trash2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from "lucide-react";
import { CustomDropdown } from "@/app/components/shared/CustomDropdown";
import { QuickAccessButton } from "@/app/components/shared/QuickAccessButton";
import { US_STATES } from "@/lib/formConfig/constants";
import {
  POVERTY_GUIDELINES,
  getSponsorshipThreshold,
  resolveJurisdiction,
  getJurisdictionLabel,
} from "@/lib/tools/sponsorship/povertyGuidelines";

import {
  calculateSponsorshipHouseholdSize,
  getSponsorshipResult,
  MAX_JOINT_SPONSORS,
} from "@/lib/tools/sponsorship/affidavitOfSupport";

// --- CONSTANTS ---
const I864P_URL = "https://www.uscis.gov/i-864p";

// --- COLOR PALETTE ---
const COLORS = {
  primary: "#0d7377", // Dark Teal
  secondary: "#0d7377", // Primary Teal (was #afdbdb which looked faded/disabled)
  household: "#6b21a8", // Rich Purple (was #cdadcc which looked faded/disabled)
  joint: "#047857", // Rich Emerald (was #89a4a0 which looked faded/disabled)
  danger: "#db8090", // Rose/Coral
};

// Accent colours used as TEXT / icons on the card: same colour in light, a lighter mix in
// dark so it stays readable on navy (light-dark() follows color-scheme, set per theme).
const ink = (c: string) => `light-dark(${c}, color-mix(in srgb, ${c} 45%, #ffffff))`;

// Poverty guideline data + threshold logic live in the shared module
// (lib/tools/sponsorship/povertyGuidelines.ts), which is state/jurisdiction
// aware. Re-exported here for any existing consumers of these names.
export { POVERTY_GUIDELINES, getSponsorshipThreshold };

// The I-864 rules live in lib/tools/sponsorship/affidavitOfSupport.ts. Re-exported here so
// older imports of these names from the component keep working.
export { calculateSponsorshipHouseholdSize, getSponsorshipResult };

export const STANDALONE_SPONSORSHIP_STORAGE_KEY = "standalone_sponsorship_calc";
export const STANDALONE_SPONSORSHIP_DRAFT_KEY = "standalone_sponsorship_calc_draft";

export const getJourneySponsorshipDraftKey = (
  journeySlug: string,
  candidateId: string = "candidate-1"
) => {
  const normSlug = journeySlug || "journey";
  const normCand = candidateId || "candidate-1";
  return `journey_${normSlug}_${normCand}_sponsorship_draft`;
};

export interface SponsorshipFormData {
  state: string;
  sponsorStatus: string;
  isMilitary: boolean | null;
  isMarried: boolean | null;
  relationshipToApplicant: string;
  numberOfChildren: number;
  taxDependents: number;
  hasPreviousSponsorship: boolean | null;
  previousSponsoredCount: number;
  currentSponsoredApplicant: boolean;
  currentSponsoredSpouse: boolean;
  currentSponsoredChildren: number;
  agi: number;
  currentAnnualIncome: number;
  householdMembers: Array<{ id: string; relationship: string; annualIncome: number }>;
  jointSponsors: Array<{
    id: string;
    name: string;
    relationship: string;
    annualIncome: number;
    /** People in the joint sponsor's own household, them included, not counting the immigrants. */
    ownHouseholdSize?: number;
  }>;
  assetValue: number;
  sponsorDeceased: boolean;
  isVAWA: boolean;
  isWidow: boolean;
  isSpecialImmigrant: boolean;
  // Child & INA 320 specific fields
  beneficiaryRelationship?: "spouse" | "child" | "parent" | "sibling" | "other" | "";
  childAgeBand?: "under_18" | "18_20" | "";
  childRelationshipType?: "biological" | "adopted" | "stepchild" | "";
  childLivesInUSCitizenCustody?: boolean | null;
  isChildCitizenshipActExempt?: boolean;
}

export interface SponsorshipCalculatorDraft {
  stepIdx: number;
  data: SponsorshipFormData;
  updatedAt: string;
}

export interface SponsorshipCalculatorToolProps extends ToolModeProps {
  isOpen?: boolean;
  onClose?: () => void;
  initialData?: any;
  initialStep?: number;
  onSave?: (result: any) => void;
  onProgressChange?: (draft: SponsorshipCalculatorDraft) => void;
  // When true, the sponsor state was supplied by the Journey/profile and is
  // shown read-only (the user is not asked to re-enter it). Defaults to false
  // (standalone), where a required state selector is shown.
  lockState?: boolean;
  candidateInfo?: {
    id?: string;
    name?: string;
    relation?: string;
    visaCategory?: string;
  };
  journeyTier?: string | null;
  /** Journey chrome: when true the tool renders inline under the roadmap breadcrumb
   *  (no fixed overlay, no own topbar, no body scroll-lock) — the same pattern as
   *  Medical / PCC / Consultation. Passed by EmbeddedToolContainer for toolbox launches. */
  embedded?: boolean;
  /** Standalone ToolLayout: renders inline inside the single-column bench container with
   *  its own step progress bar and reset controls, without modal overlay or fixed backdrop. */
  standalonePage?: boolean;
}

const getDefaultFormData = (initial?: any): SponsorshipFormData => ({
  state: initial?.state || "",
  sponsorStatus: initial?.sponsorStatus || "",
  isMilitary: initial?.isMilitary ?? null,
  isMarried: initial?.isMarried ?? null,
  relationshipToApplicant: initial?.relationshipToApplicant || "",
  numberOfChildren: initial?.numberOfChildren || 0,
  taxDependents: initial?.taxDependents || 0,
  hasPreviousSponsorship: initial?.hasPreviousSponsorship ?? null,
  previousSponsoredCount: initial?.previousSponsoredCount || 0,
  currentSponsoredApplicant: true,
  currentSponsoredSpouse: initial?.currentSponsoredSpouse || false,
  currentSponsoredChildren: initial?.currentSponsoredChildren || 0,
  agi: initial?.agi || 0,
  currentAnnualIncome: initial?.currentAnnualIncome || 0,
  householdMembers: initial?.householdMembers || [],
  jointSponsors: initial?.jointSponsors || [],
  // Advanced Options
  assetValue: initial?.assetValue || 0,
  sponsorDeceased: initial?.sponsorDeceased || false,
  isVAWA: initial?.isVAWA || false,
  isWidow: initial?.isWidow || false,
  isSpecialImmigrant: initial?.isSpecialImmigrant || false,
  // Child & INA 320 specific fields
  beneficiaryRelationship:
    initial?.beneficiaryRelationship ||
    (initial?.relationshipToApplicant === "spouse"
      ? "spouse"
      : initial?.relationshipToApplicant === "child"
        ? "child"
        : initial?.relationshipToApplicant === "parent"
          ? "parent"
          : ""),
  childAgeBand: initial?.childAgeBand || "",
  childRelationshipType: initial?.childRelationshipType || "",
  childLivesInUSCitizenCustody: initial?.childLivesInUSCitizenCustody ?? null,
  isChildCitizenshipActExempt: initial?.isChildCitizenshipActExempt || false,
});

export default function SponsorshipCalculatorTool({
  isOpen = true,
  onClose,
  initialData,
  initialStep,
  onSave,
  onProgressChange,
  lockState = false,
  candidateInfo,
  embedded,
  standalonePage = false,
  mode: propMode,
  journeyContext: propContext,
  journeyTier: propJourneyTier,
}: SponsorshipCalculatorToolProps) {
  const { isJourney, journeyContext, journeyTier } = useResolveToolMode({
    mode: propMode,
    journeyContext: propContext,
    journeyTier: propJourneyTier,
  });

  const accountPlan = usePlan();
  const { profile, updateProfile } = useUserProfile();

  // Determine effective plan tier: in journey mode, evaluate against the specific journey's tier (matching RoadmapLayoutEngine), otherwise account tier
  const rawJourneyTier = propJourneyTier ?? journeyTier ?? journeyContext?.subscriptionTier;
  const effectiveTier: PlanTier = useMemo(() => {
    if (isJourney) {
      if (rawJourneyTier) {
        return normalizePlanTier(rawJourneyTier);
      }
      if (
        journeyContext?.journeyCategory &&
        accountPlan.journeyTiers[journeyContext.journeyCategory]
      ) {
        return accountPlan.journeyTiers[journeyContext.journeyCategory];
      }
    }
    return accountPlan.tier;
  }, [isJourney, rawJourneyTier, journeyContext, accountPlan.journeyTiers, accountPlan.tier]);

  const effectiveDraftKey = React.useMemo(() => {
    if (isJourney && journeyContext?.journeySlug) {
      return getJourneySponsorshipDraftKey(journeyContext.journeySlug, journeyContext.candidateId);
    }
    return STANDALONE_SPONSORSHIP_DRAFT_KEY;
  }, [isJourney, journeyContext]);

  // Synchronously compute initial state on first mount to prevent race conditions
  const getInitialState = React.useCallback((): { step: number; formData: SponsorshipFormData } => {
    // 1. If explicit initialData passed with keys
    if (initialData && Object.keys(initialData).length > 0) {
      return {
        step: typeof initialStep === "number" ? initialStep : 0,
        formData: getDefaultFormData(initialData),
      };
    }

    // 2. Try loading isolated draft from localStorage
    if (typeof window !== "undefined") {
      try {
        const draftJson = localStorage.getItem(effectiveDraftKey);
        if (draftJson) {
          const draft: SponsorshipCalculatorDraft = JSON.parse(draftJson);
          if (draft && draft.data) {
            return {
              step:
                typeof initialStep === "number"
                  ? initialStep
                  : typeof draft.stepIdx === "number"
                    ? draft.stepIdx
                    : 0,
              formData: getDefaultFormData(draft.data),
            };
          }
        }
      } catch (e) {
        console.warn("Could not parse sponsorship calculator draft:", e);
      }

      // 3. If standalone and user is logged in, check profile DB
      if (!isJourney && profile?.standaloneSponsorshipDraft?.data) {
        return {
          step:
            typeof initialStep === "number"
              ? initialStep
              : (profile.standaloneSponsorshipDraft.stepIdx ?? 0),
          formData: getDefaultFormData(profile.standaloneSponsorshipDraft.data),
        };
      }

      // 4. If standalone and saved result exists, restore raw data
      if (!isJourney) {
        try {
          const cachedStandalone = localStorage.getItem(STANDALONE_SPONSORSHIP_STORAGE_KEY);
          if (cachedStandalone) {
            const parsed = JSON.parse(cachedStandalone);
            if (parsed?.raw) {
              return {
                step: typeof initialStep === "number" ? initialStep : 10,
                formData: getDefaultFormData(parsed.raw),
              };
            }
          }
        } catch (e) {}
      }
    }

    return {
      step: typeof initialStep === "number" ? initialStep : 0,
      formData: getDefaultFormData(initialData),
    };
  }, [initialData, initialStep, effectiveDraftKey, isJourney, profile]);

  const [stepIdx, setStepIdx] = useState<number>(() => getInitialState().step);
  const [data, setData] = useState<SponsorshipFormData>(() => getInitialState().formData);
  const [expandedOptions, setExpandedOptions] = useState<Record<string, boolean>>({});

  // Auto-detect beneficiary relationship from journeyContext or candidateInfo
  React.useEffect(() => {
    const category = journeyContext?.journeyCategory || candidateInfo?.visaCategory;
    if (category === "IR-2" || category === "CR-2") {
      setData((prev) => {
        if (!prev.beneficiaryRelationship) {
          return {
            ...prev,
            beneficiaryRelationship: "child",
            relationshipToApplicant: "child",
          };
        }
        return prev;
      });
    } else if (category === "IR-1" || category === "CR-1") {
      setData((prev) => {
        if (!prev.beneficiaryRelationship) {
          return {
            ...prev,
            beneficiaryRelationship: "spouse",
            relationshipToApplicant: "spouse",
          };
        }
        return prev;
      });
    } else if (category === "IR-5") {
      setData((prev) => {
        if (!prev.beneficiaryRelationship) {
          return {
            ...prev,
            beneficiaryRelationship: "parent",
            relationshipToApplicant: "parent",
          };
        }
        return prev;
      });
    } else if (category === "F-4") {
      setData((prev) => {
        if (!prev.beneficiaryRelationship) {
          return {
            ...prev,
            beneficiaryRelationship: "sibling",
            relationshipToApplicant: "sibling",
          };
        }
        return prev;
      });
    }
  }, [journeyContext?.journeyCategory, candidateInfo?.visaCategory]);

  React.useEffect(() => {
    if (isOpen && !embedded && !standalonePage) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen, embedded, standalonePage]);

  const prevInitialDataRef = React.useRef<string>(JSON.stringify(initialData || {}));
  const prevIsOpenRef = React.useRef<boolean>(isOpen);
  const lastSavedSnapshotRef = React.useRef<string>("");

  // Sync state only if initialData actually changed or when modal opens
  React.useEffect(() => {
    const isOpening = isOpen && !prevIsOpenRef.current;
    prevIsOpenRef.current = isOpen;

    if (!isOpen) return;

    const currentInitStr = JSON.stringify(initialData || {});
    if (
      isOpening ||
      (currentInitStr !== prevInitialDataRef.current && Object.keys(initialData || {}).length > 0)
    ) {
      prevInitialDataRef.current = currentInitStr;
      if (initialData && Object.keys(initialData).length > 0) {
        setData((prev) => ({
          ...prev,
          ...getDefaultFormData(initialData),
          state: initialData.state ?? prev.state,
        }));
        if (typeof initialStep === "number") {
          setStepIdx(initialStep);
        }
      }
    }
  }, [isOpen, initialData, initialStep]);

  // Auto-save draft progress on changes while open (guarded by snapshot comparison)
  React.useEffect(() => {
    if (!isOpen) return;

    const currentSnapshot = JSON.stringify({ stepIdx, data });
    if (lastSavedSnapshotRef.current === currentSnapshot) return;
    lastSavedSnapshotRef.current = currentSnapshot;

    const draftPayload: SponsorshipCalculatorDraft = {
      stepIdx,
      data,
      updatedAt: new Date().toISOString(),
    };

    try {
      localStorage.setItem(effectiveDraftKey, JSON.stringify(draftPayload));
      onProgressChange?.(draftPayload);

      // Save to Supabase user_profiles if in standalone mode and user is logged in
      if (!isJourney && updateProfile) {
        updateProfile({ standaloneSponsorshipDraft: draftPayload }, { silent: true });
      }
    } catch (e) {
      console.warn("Error auto-saving sponsorship draft:", e);
    }
  }, [isOpen, stepIdx, data, effectiveDraftKey, onProgressChange, isJourney, updateProfile]);

  const handleResetProgress = () => {
    try {
      localStorage.removeItem(effectiveDraftKey);
      if (!isJourney && updateProfile) {
        updateProfile(
          {
            standaloneSponsorshipDraft: undefined,
          },
          { silent: true }
        );
      }
    } catch {}
    const defaultData = getDefaultFormData(lockState ? { state: data.state } : undefined);
    setData(defaultData);
    setStepIdx(0);
    onProgressChange?.({
      stepIdx: 0,
      data: defaultData,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleCompleteSave = () => {
    const finalResult = getSponsorshipResult(data);
    try {
      // Clear draft once completed
      localStorage.removeItem(effectiveDraftKey);

      // In standalone mode, persist to standalone storage and database
      if (!isJourney) {
        localStorage.setItem(STANDALONE_SPONSORSHIP_STORAGE_KEY, JSON.stringify(finalResult));
        localStorage.removeItem(STANDALONE_SPONSORSHIP_DRAFT_KEY);
        if (updateProfile) {
          updateProfile(
            {
              standaloneSponsorshipCalc: finalResult,
              standaloneSponsorshipDraft: undefined,
            },
            { silent: true }
          );
        }
      }
    } catch (e) {
      console.warn("Error finalizing sponsorship storage:", e);
    }

    onSave?.(finalResult);
  };

  if (!isOpen) return null;

  const result = getSponsorshipResult(data);
  const getStepColor = (idx: number) => {
    switch (idx) {
      case 9:
        return "#d97706"; // Alternatives (Amber)
      default:
        return COLORS.primary;
    }
  };
  const stepColor = getStepColor(stepIdx);

  // Check if current data qualifies for the INA Section 320 4-step exemption flow
  const isExemptChild =
    Boolean(data.isChildCitizenshipActExempt) ||
    (data.beneficiaryRelationship === "child" &&
      data.sponsorStatus === "citizen" &&
      data.childAgeBand === "under_18" &&
      data.childRelationshipType !== "stepchild" &&
      data.childLivesInUSCitizenCustody === true);

  const totalSteps = isExemptChild ? 4 : 11;
  const currentDisplayStep = isExemptChild ? Math.min(stepIdx + 1, 4) : stepIdx + 1;

  // --- INTERNAL HELPERS ---
  const generateId = () => Math.random().toString(36).substr(2, 9);
  const toggleOption = (id: string) => setExpandedOptions((prev) => ({ ...prev, [id]: !prev[id] }));

  const addHouseholdMember = () => {
    setData({
      ...data,
      householdMembers: [
        ...data.householdMembers,
        { id: generateId(), relationship: "", annualIncome: 0 },
      ],
    });
  };

  const removeHouseholdMember = (id: string) => {
    setData({
      ...data,
      householdMembers: data.householdMembers.filter((m: any) => m.id !== id),
    });
  };

  const updateHouseholdMember = (id: string, updates: any) => {
    setData({
      ...data,
      householdMembers: data.householdMembers.map((m: any) =>
        m.id === id ? { ...m, ...updates } : m
      ),
    });
  };

  const addJointSponsor = () => {
    // Form I-864 Instructions: "There may be no more than two joint sponsors."
    if (data.jointSponsors.length >= MAX_JOINT_SPONSORS) return;
    setData({
      ...data,
      jointSponsors: [
        ...data.jointSponsors,
        { id: generateId(), name: "", relationship: "", annualIncome: 0, ownHouseholdSize: 1 },
      ],
    });
  };

  const removeJointSponsor = (id: string) => {
    setData({
      ...data,
      jointSponsors: data.jointSponsors.filter((s: any) => s.id !== id),
    });
  };

  const updateJointSponsor = (id: string, updates: any) => {
    setData({
      ...data,
      jointSponsors: data.jointSponsors.map((s: any) => (s.id === id ? { ...s, ...updates } : s)),
    });
  };

  return (
    <div
      className={
        embedded || standalonePage
          ? "flex w-full flex-col font-sans"
          : "animate-in slide-in-from-bottom-[18px] fixed inset-0 z-[150] flex flex-col overflow-hidden bg-surface-raised font-sans duration-[0.28s] ease-in-out"
      }
    >
      {/* Topbar (overlay / modal mode only) */}
      {!embedded && !standalonePage && (
        <div className="flex h-[64px] shrink-0 items-center gap-4 border-b border-[var(--rv-line)] bg-surface-raised px-6">
          <button
            onClick={onClose}
            className="hover:bg-primary/10 focus:ring-primary flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-none bg-surface-sunken text-[var(--rv-soft)] transition-all outline-none focus:ring-2"
          >
            <X size={16} strokeWidth={2} />
          </button>
          {candidateInfo?.name && (
            <div className="hidden shrink-0 items-center gap-1.5 rounded-full border border-brand/25 bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand-text sm:inline-flex">
              <Users className="h-3 w-3 text-brand-text" />
              <span>
                Beneficiary: {candidateInfo.name}{" "}
                {candidateInfo.relation ? `(${candidateInfo.relation})` : ""}
              </span>
            </div>
          )}
          <div className="h-[5px] flex-1 overflow-hidden rounded-[10px] bg-[var(--rv-line)]">
            <div
              className="h-full bg-linear-to-r transition-all duration-500"
              style={{
                width: `${Math.round((currentDisplayStep / totalSteps) * 100)}%`,
                backgroundColor: COLORS.primary,
              }}
            />
          </div>
          <div className="shrink-0 text-[12px] font-medium whitespace-nowrap text-[var(--rv-muted)]">
            {currentDisplayStep} / {totalSteps}
          </div>
          <button
            onClick={handleResetProgress}
            title="Reset progress and start over"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-none bg-surface-sunken text-xs text-subtle transition-colors hover:bg-line"
          >
            <RotateCcw size={13} />
          </button>
          <QuickAccessButton
            item={{
              id: "sponsorship-calculator",
              title: "Sponsorship Calculator",
              href: "/affidavit-support-calculator",
              icon_name: "Calculator",
            }}
            mode="icon"
          />
        </div>
      )}

      {/* Step header inside the tool layout (standalone page and journey) */}
      {(standalonePage || embedded) && (
        <div className="mb-8 flex flex-col gap-2.5 border-b border-tool-line/70 pb-5">
          <div className="flex items-center justify-between text-xs font-semibold text-tool-ink">
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2 w-2 rounded-full bg-[var(--tool-accent)]" />
              <span className="font-bold text-tool-ink">
                Step {currentDisplayStep} of {totalSteps}
              </span>
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleResetProgress}
                className="inline-flex items-center gap-1.5 rounded-lg border border-tool-line bg-tool-card px-3 py-1.5 text-xs font-semibold text-tool-muted shadow-2xs transition hover:bg-tool-paper hover:text-tool-ink active:scale-[0.98]"
                title="Reset progress and start over"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Start Fresh</span>
              </button>
            </div>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--tool-accent-tint)]">
            <div
              className="h-full rounded-full bg-[var(--tool-accent)] transition-all duration-500"
              style={{
                width: `${Math.round((currentDisplayStep / totalSteps) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Body */}
      <div
        className={
          embedded || standalonePage
            ? "flex w-full flex-col items-center py-2"
            : "flex flex-1 flex-col items-center overflow-y-auto bg-surface-raised p-[48px_24px_40px]"
        }
      >
        <div className="flex w-full max-w-[580px] flex-col">
          {(() => {
            const step = stepIdx;

            const renderFinalPlan = (isExemptFlow: boolean) => (
              <ResultGate
                feature="sponsorship_calc"
                planTier={effectiveTier}
                standaloneToolId={isJourney ? undefined : "sponsorship-calculator"}
              >
                <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                  <div
                    className="mb-4 text-center text-[11px] font-semibold tracking-widest uppercase"
                    style={{ color: ink(COLORS.primary) }}
                  >
                    Step {isExemptFlow ? 4 : 11} of {isExemptFlow ? 4 : 11}
                  </div>
                  <h2 className="mb-6 text-center text-[clamp(22px,3.5vw,28px)] font-black text-[var(--rv-navy)]">
                    {isExemptFlow ? "Final Exemption Plan" : "Final Sponsorship Plan"}
                  </h2>

                  <div className="mb-8 space-y-4">
                    <div
                      className="rounded-3xl border-2 p-8 text-center"
                      style={{
                        backgroundColor: result.isEligible
                          ? `${COLORS.secondary}20`
                          : `${COLORS.danger}20`,
                        borderColor: result.isEligible ? COLORS.secondary : COLORS.danger,
                      }}
                    >
                      {result.isChildCitizenshipActExempt ? (
                        <>
                          <div className="mb-2 text-[10px] font-black tracking-widest text-brand-text uppercase">
                            Exemption Status
                          </div>
                          <div className="mb-3 text-2xl font-black text-brand-text sm:text-3xl">
                            EXEMPT FROM I-864 &#x2713;
                          </div>
                          <div className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-brand/15 px-3 py-1 text-xs font-bold text-brand-text">
                            Child Citizenship Act of 2000 (INA Section 320)
                          </div>
                          <p className="text-[14px] leading-relaxed font-medium text-subtle">
                            Your child automatically acquires U.S. citizenship upon admission to the
                            United States as a permanent resident. No minimum income requirement or
                            joint sponsor is required.
                          </p>
                        </>
                      ) : (
                        <>
                          <div className="mb-3 text-[10px] font-black tracking-widest text-subtle uppercase">
                            Final Conclusion
                          </div>
                          <div
                            className="mb-3 text-3xl font-black"
                            style={{ color: ink(result.isEligible ? COLORS.primary : COLORS.danger) }}
                          >
                            {result.isEligible ? "ELIGIBLE \u2713" : "NOT ELIGIBLE \u2717"}
                          </div>
                          <p className="text-[14px] leading-relaxed font-medium text-subtle">
                            Total Household Income:{" "}
                            <strong className="text-lg text-[var(--rv-navy)]">
                              ${(result.totalIncome ?? 0).toLocaleString()}
                            </strong>
                            <br />
                            Required (Household of {result.householdSize}):{" "}
                            <strong className="text-lg text-[var(--rv-navy)]">
                              ${(result.requiredIncome ?? 0).toLocaleString()}
                            </strong>
                            {result.jurisdiction && (
                              <>
                                <br />
                                <span className="text-[12px] text-subtle">
                                  Based on {getJurisdictionLabel(result.jurisdiction)} poverty
                                  guidelines
                                </span>
                              </>
                            )}
                          </p>
                        </>
                      )}
                    </div>

                    {result.feeExempt && (
                      <div className="rounded-xl border border-warning/25 bg-warning-soft/70 p-4 text-left">
                        <div className="flex items-start gap-2.5">
                          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
                          <div>
                            <p className="text-xs font-bold text-warning">
                              $120 CEAC Affidavit of Support Fee Waiver
                            </p>
                            <p className="mt-0.5 text-[12px] leading-relaxed text-warning">
                              Intending immigrants filing Form I-864W are exempt from paying the
                              $120 Affidavit of Support fee. If CEAC bills this fee, submit an
                              inquiry to NVC via their Public Inquiry Form to request the fee be
                              waived before paying.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {data.beneficiaryRelationship === "child" &&
                      !result.isChildCitizenshipActExempt && (
                        <div className="rounded-xl border border-info/25 bg-info-soft/70 p-4 text-left">
                          <p className="text-xs font-bold text-info">
                            Child Sponsorship Note (Form I-864 Required)
                          </p>
                          <p className="mt-0.5 text-[12px] leading-relaxed text-info">
                            {data.childRelationshipType === "stepchild"
                              ? "Stepchildren do not acquire automatic citizenship under INA Section 320. Form I-864 and 125% of HHS Poverty Guidelines apply."
                              : data.childAgeBand === "18_20"
                                ? "Children aged 18 to 20 at admission do not qualify under INA Section 320. Standard Form I-864 and 125% Poverty Guidelines apply."
                                : "Standard Form I-864 is required. As the child of a U.S. citizen, the statutory 3x asset multiplier applies (8 CFR Section 213a.2(c)(2)(iii)(B))."}
                          </p>
                        </div>
                      )}

                    <div className="flex flex-col items-start justify-between gap-2 border-b border-line/60 px-1 pb-4 text-[12px] text-[var(--rv-muted)] sm:flex-row sm:items-center">
                      <span>
                        Poverty guidelines last updated: <strong>March 1, 2026</strong>
                      </span>
                      <a
                        href={I864P_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 font-semibold transition-all hover:underline hover:opacity-85"
                        style={{ color: ink(COLORS.primary) }}
                      >
                        Official USCIS I-864P Guidelines &rarr;
                      </a>
                    </div>

                    <div className="rounded-2xl border-2 border-line/60 bg-surface/50 p-6">
                      <div className="mb-4 text-[11px] font-bold tracking-wider text-faint uppercase">
                        Required Forms
                      </div>
                      <div className="space-y-3">
                        {result.forms.map((f: any, i: number) => (
                          <div
                            key={i}
                            className="flex items-start gap-3 rounded-2xl border border-line bg-surface-raised p-4 shadow-sm"
                          >
                            <FileText
                              size={20}
                              className="mt-1 shrink-0"
                              style={{ color: ink(COLORS.primary) }}
                            />
                            <div>
                              <div className="text-sm leading-tight font-black text-strong">
                                {f.name}
                              </div>
                              <div className="text-[11px] font-medium text-subtle">{f.sub}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col-reverse gap-3 sm:flex-row sm:gap-[10px]">
                    <button
                      type="button"
                      onClick={() =>
                        setStepIdx(
                          isExemptFlow ? 2 : data.assetValue > 0 || data.sponsorDeceased ? 9 : 8
                        )
                      }
                      className="flex w-full items-center justify-center gap-2 rounded-[10px] border-[1.5px] border-[var(--rv-line)] bg-transparent px-5 py-3 font-medium text-[var(--rv-soft)] whitespace-nowrap transition-all hover:border-[var(--rv-soft)] sm:w-auto sm:p-[13px_22px]"
                    >
                      <ArrowLeft size={14} className="shrink-0" /> Edit Info
                    </button>
                    <button
                      type="button"
                      onClick={handleCompleteSave}
                      style={{ backgroundColor: COLORS.primary }}
                      className="flex w-full flex-1 items-center justify-center gap-2 rounded-[10px] px-5 py-3.5 text-center text-sm font-semibold text-white shadow-lg transition-all hover:-translate-y-px hover:opacity-90 sm:p-[14px_22px] sm:text-[15px]"
                    >
                      <span>{isJourney ? "Complete & Save to Roadmap" : "Complete & Save Calculation"}</span>
                      <ArrowRight size={14} className="shrink-0" />
                    </button>
                  </div>
                </div>
              </ResultGate>
            );

            if (step === 0) {
              return (
                <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div
                      className="text-[11px] font-semibold tracking-widest uppercase"
                      style={{ color: ink(COLORS.primary) }}
                    >
                      Sponsorship Calculator · Step 1 of {totalSteps}
                    </div>
                    {candidateInfo?.name && (
                      <div className="inline-flex items-center gap-1 rounded-full border border-brand/25 bg-brand-soft px-2 py-0.5 text-[10px] font-semibold text-brand-text">
                        <Users className="h-2.5 w-2.5 text-brand-text" />
                        <span>{candidateInfo.name}</span>
                      </div>
                    )}
                  </div>
                  <h2 className="mb-2 text-[clamp(22px,3.5vw,28px)] leading-[1.3] font-black text-[var(--rv-navy)]">
                    Welcome to the Sponsorship Calculator
                  </h2>
                  <p className="mb-6 text-[14px] leading-[1.7] text-[var(--rv-soft)]">
                    This tool determines your sponsorship strategy based on USCIS requirements. We
                    use your <strong className="text-[var(--rv-navy)]">Current Annual Income</strong> for
                    eligibility, and your{" "}
                    <strong className="text-[var(--rv-navy)]">AGI from tax records</strong> as documentary
                    evidence.
                  </p>
                  <div
                    className="mb-4 rounded-[10px] p-[14px_16px]"
                    style={{
                      backgroundColor: `${COLORS.secondary}20`,
                      border: `1px solid ${COLORS.secondary}50`,
                    }}
                  >
                    <p className="text-[13px] leading-[1.6] text-[var(--rv-soft)]">
                      Keep your most recent federal tax return (Form 1040) and current pay stubs
                      handy.
                    </p>
                  </div>
                  <div className="mb-6 flex flex-col items-start justify-between gap-2 border-t border-line/60 pt-4 text-[12px] text-[var(--rv-muted)] sm:flex-row sm:items-center">
                    <span>
                      Poverty guidelines last updated: <strong>March 1, 2026</strong>
                    </span>
                    <a
                      href={I864P_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 font-semibold transition-all hover:underline hover:opacity-85"
                      style={{ color: ink(COLORS.primary) }}
                    >
                      Official USCIS I-864P Guidelines &rarr;
                    </a>
                  </div>
                  <button
                    onClick={() => setStepIdx(1)}
                    style={{ backgroundColor: COLORS.primary }}
                    className="w-full rounded-[10px] p-[14px_22px] text-[15px] font-semibold text-white transition-all hover:-translate-y-px hover:opacity-90"
                  >
                    Get Started →
                  </button>
                </div>
              );
            }

            if (step === 1) {
              return (
                <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                  <div
                    className="mb-4 text-center text-[11px] font-semibold tracking-widest uppercase"
                    style={{ color: ink(stepColor) }}
                  >
                    Step 2 of {totalSteps}
                  </div>
                  <h2 className="mb-4 text-center text-[clamp(22px,3.5vw,28px)] font-black text-[var(--rv-navy)]">
                    Petitioner Status
                  </h2>
                  <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setData({ ...data, sponsorStatus: "citizen" })}
                      className={`rounded-xl border-2 p-4 transition-all ${data.sponsorStatus === "citizen" ? "" : "border-line hover:bg-surface"}`}
                      style={{
                        borderColor: data.sponsorStatus === "citizen" ? "#0d7377" : undefined,
                        backgroundColor:
                          data.sponsorStatus === "citizen" ? `${COLORS.joint}10` : undefined,
                      }}
                    >
                      <Shield className="mx-auto mb-2 h-8 w-8" style={{ color: ink(COLORS.joint) }} />
                      <p className="font-semibold text-strong">US Citizen</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setData({ ...data, sponsorStatus: "greenCard" })}
                      className={`rounded-xl border-2 p-4 transition-all ${data.sponsorStatus === "greenCard" ? "border-warning/60 bg-warning-soft/50" : "border-line hover:bg-surface"}`}
                    >
                      <User className="mx-auto mb-2 h-8 w-8 text-subtle" />
                      <p className="font-semibold text-strong">Green Card Holder</p>
                    </button>
                  </div>

                  {data.sponsorStatus === "greenCard" && (
                    <div className="animate-in fade-in mb-6 rounded-xl border border-warning/40 bg-warning-soft p-4 text-left duration-200">
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
                        <div>
                          <p className="text-xs font-bold text-warning">
                            These Petitions Require U.S. Citizenship
                          </p>
                          <p className="mt-1 text-[12px] leading-relaxed text-warning">
                            Only U.S. citizens can petition for Immediate Relative immigrant visas
                            (IR-1 spouse, IR-2 child, or IR-5 parent) or for a brother or sister
                            (F-4). Lawful Permanent Residents (Green Card holders) cannot file these
                            petitions.
                          </p>
                          <p className="mt-1.5 text-[12px] leading-relaxed text-warning">
                            Green Card holders must file under Family Preference categories (such as{" "}
                            <strong>F2A</strong> for spouse/minor child), which are subject to
                            annual visa waiting lists and different processing rules. U.S.
                            citizenship is required to proceed with this Immediate Relative
                            sponsorship calculator.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="mb-6">
                    <p className="mb-3 text-[14px] font-semibold text-[var(--rv-navy)]">
                      Are you active-duty US Military?
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => setData({ ...data, isMilitary: true })}
                        className={`rounded-xl border-2 p-3 transition-all ${data.isMilitary === true ? "" : "border-line"}`}
                        style={{
                          borderColor: data.isMilitary === true ? "#0d7377" : undefined,
                          backgroundColor:
                            data.isMilitary === true ? `${COLORS.joint}10` : undefined,
                        }}
                      >
                        Yes
                      </button>
                      <button
                        onClick={() => setData({ ...data, isMilitary: false })}
                        className={`rounded-xl border-2 p-3 transition-all ${data.isMilitary === false ? "" : "border-line"}`}
                        style={{
                          borderColor: data.isMilitary === false ? "#0d7377" : undefined,
                          backgroundColor:
                            data.isMilitary === false ? `${COLORS.joint}10` : undefined,
                        }}
                      >
                        No
                      </button>
                    </div>
                  </div>
                  <div className="mb-6">
                    <p className="mb-3 text-[14px] font-semibold text-[var(--rv-navy)]">
                      Sponsor's state of residence
                    </p>
                    {lockState && data.state ? (
                      <div
                        className="flex items-center justify-between rounded-[10px] p-[12px_16px]"
                        style={{
                          backgroundColor: `${COLORS.secondary}20`,
                          border: `1px solid ${COLORS.secondary}50`,
                        }}
                      >
                        <span className="text-[14px] font-semibold text-[var(--rv-navy)]">
                          {US_STATES.find((s) => s.value === data.state)?.label || data.state}
                        </span>
                        <span className="text-[12px] text-[var(--rv-muted)]">From your profile</span>
                      </div>
                    ) : (
                      <>
                        <CustomDropdown
                          options={US_STATES}
                          value={data.state}
                          onChange={(value: string) => setData({ ...data, state: value })}
                          placeholder="Select your state"
                        />
                        <p className="mt-2 text-[12px] text-[var(--rv-muted)]">
                          Poverty guidelines are higher for Alaska and Hawaii. All other states use
                          the same federal thresholds.
                        </p>
                      </>
                    )}
                  </div>
                  <div className="flex gap-[10px]">
                    <button
                      onClick={() => setStepIdx(0)}
                      className="flex items-center gap-2 rounded-[10px] border-[1.5px] border-[var(--rv-line)] bg-transparent p-[13px_22px] font-medium text-[var(--rv-soft)] hover:border-[var(--rv-soft)]"
                    >
                      <ArrowLeft size={14} /> Back
                    </button>
                    <button
                      type="button"
                      disabled={
                        !data.sponsorStatus ||
                        data.sponsorStatus === "greenCard" ||
                        data.isMilitary === null ||
                        !data.state
                      }
                      onClick={() => setStepIdx(2)}
                      style={{
                        backgroundColor:
                          !data.sponsorStatus ||
                          data.sponsorStatus === "greenCard" ||
                          data.isMilitary === null ||
                          !data.state
                            ? "var(--line)"
                            : "#0d7377",
                      }}
                      className={`flex flex-1 items-center justify-center gap-2 rounded-[10px] p-[14px_22px] text-[15px] font-semibold transition-all ${
                        !data.sponsorStatus ||
                        data.sponsorStatus === "greenCard" ||
                        data.isMilitary === null ||
                        !data.state
                          ? "cursor-not-allowed text-faint"
                          : "text-white hover:opacity-90"
                      }`}
                    >
                      Continue <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              );
            }

            if (step === 2) {
              const isChild = data.beneficiaryRelationship === "child";
              const isChildExempt =
                data.sponsorStatus === "citizen" &&
                data.childAgeBand === "under_18" &&
                data.childRelationshipType !== "stepchild" &&
                data.childLivesInUSCitizenCustody === true;

              const isChildScreenerAnswered =
                Boolean(data.childAgeBand) &&
                Boolean(data.childRelationshipType) &&
                data.childLivesInUSCitizenCustody !== null;

              const isStep2Complete =
                data.isMarried !== null &&
                Boolean(data.beneficiaryRelationship) &&
                (!isChild || isChildScreenerAnswered);

              return (
                <div className="animate-in fade-in slide-in-from-right-4 text-center duration-300">
                  <div
                    className="mb-4 text-[11px] font-semibold tracking-widest uppercase"
                    style={{ color: ink(stepColor) }}
                  >
                    Step 3 of {totalSteps}
                  </div>
                  <h2 className="mb-6 text-[clamp(22px,3.5vw,28px)] font-black text-[var(--rv-navy)]">
                    Marital & Beneficiary Status
                  </h2>

                  {/* Section 1: Sponsor Marital Status */}
                  <div className="mb-6">
                    <p className="mb-3 text-left text-[13px] font-bold tracking-wider text-default uppercase">
                      1. What is your marital status?
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setData({ ...data, isMarried: true })}
                        className={`rounded-xl border-2 p-4 transition-all ${data.isMarried === true ? "" : "border-line hover:bg-surface"}`}
                        style={{
                          borderColor: data.isMarried === true ? COLORS.primary : undefined,
                          backgroundColor:
                            data.isMarried === true ? `${COLORS.primary}10` : undefined,
                        }}
                      >
                        <Users className="mx-auto mb-2 h-8 w-8" style={{ color: ink(COLORS.primary) }} />
                        <p className="font-semibold text-strong">Married</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setData({ ...data, isMarried: false })}
                        className={`rounded-xl border-2 p-4 transition-all ${data.isMarried === false ? "" : "border-line hover:bg-surface"}`}
                        style={{
                          borderColor: data.isMarried === false ? COLORS.primary : undefined,
                          backgroundColor:
                            data.isMarried === false ? `${COLORS.primary}10` : undefined,
                        }}
                      >
                        <User className="mx-auto mb-2 h-8 w-8" style={{ color: ink(COLORS.primary) }} />
                        <p className="font-semibold text-strong">Single / Not Married</p>
                      </button>
                    </div>
                  </div>

                  {/* Section 2: Beneficiary Relationship */}
                  <div className="mb-6">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-left text-[13px] font-bold tracking-wider text-default uppercase">
                        2. Whom are you petitioning for / sponsoring?
                      </p>
                      {journeyContext?.journeyCategory && (
                        <span className="rounded-full border border-brand/25 bg-brand-soft px-2 py-0.5 text-[10px] font-bold text-brand-text">
                          {journeyContext.journeyCategory} Journey
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                      {[
                        { id: "spouse", label: "Spouse", sub: "IR-1 / CR-1" },
                        { id: "child", label: "Child", sub: "IR-2 / CR-2" },
                        { id: "parent", label: "Parent", sub: "IR-5" },
                        { id: "sibling", label: "Brother or Sister", sub: "F-4" },
                        { id: "other", label: "Other Relative", sub: "Family Preference" },
                      ].map((item) => {
                        const isSelected = data.beneficiaryRelationship === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setData({
                                ...data,
                                beneficiaryRelationship: item.id as any,
                                relationshipToApplicant: item.id,
                                ...(item.id !== "child"
                                  ? {
                                      childAgeBand: "",
                                      childRelationshipType: "",
                                      childLivesInUSCitizenCustody: null,
                                      isChildCitizenshipActExempt: false,
                                    }
                                  : {}),
                              });
                            }}
                            className={`rounded-xl border-2 p-3 text-left transition-all ${isSelected ? "" : "border-line hover:bg-surface"}`}
                            style={{
                              borderColor: isSelected ? COLORS.primary : undefined,
                              backgroundColor: isSelected ? `${COLORS.primary}10` : undefined,
                            }}
                          >
                            <p className="text-sm font-bold text-strong">{item.label}</p>
                            <p className="text-[11px] text-subtle">{item.sub}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Section 3: Child Citizenship Act (INA § 320) Screener */}
                  {isChild && (
                    <div className="animate-in zoom-in-95 mb-6 rounded-2xl border-2 border-brand/25 bg-brand-soft/40 p-5 text-left duration-200">
                      <div className="mb-2 flex items-center gap-2">
                        <Shield className="h-5 w-5 shrink-0 text-brand-text" />
                        <h3 className="text-sm font-bold text-brand-text">
                          Child Citizenship Act of 2000 (INA Section 320) Screener
                        </h3>
                      </div>
                      <p className="mb-4 text-xs leading-relaxed text-subtle">
                        Answer the following 3 questions to check if your child qualifies for
                        automatic U.S. citizenship upon entry (Form I-864W exemption) or requires
                        standard financial sponsorship (Form I-864):
                      </p>

                      {/* Question A: Child Age */}
                      <div className="mb-4">
                        <label className="mb-2 block text-xs font-semibold text-strong">
                          A. Child's age at expected U.S. admission:
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setData({ ...data, childAgeBand: "under_18" })}
                            className={`rounded-lg border p-2.5 text-xs font-semibold transition-all ${data.childAgeBand === "under_18" ? "border-brand bg-surface-raised text-brand-text shadow-sm" : "border-line bg-surface-raised/70 text-default hover:bg-surface-raised"}`}
                          >
                            Under 18 years old
                          </button>
                          <button
                            type="button"
                            onClick={() => setData({ ...data, childAgeBand: "18_20" })}
                            className={`rounded-lg border p-2.5 text-xs font-semibold transition-all ${data.childAgeBand === "18_20" ? "border-brand bg-surface-raised text-brand-text shadow-sm" : "border-line bg-surface-raised/70 text-default hover:bg-surface-raised"}`}
                          >
                            18 to 20 years old
                          </button>
                        </div>
                      </div>

                      {/* Question B: Relationship Type */}
                      <div className="mb-4">
                        <label className="mb-2 block text-xs font-semibold text-strong">
                          B. Child's legal relationship to U.S. citizen parent:
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setData({ ...data, childRelationshipType: "biological" })
                            }
                            className={`rounded-lg border p-2.5 text-xs font-semibold transition-all ${data.childRelationshipType === "biological" ? "border-brand bg-surface-raised text-brand-text shadow-sm" : "border-line bg-surface-raised/70 text-default hover:bg-surface-raised"}`}
                          >
                            Biological
                          </button>
                          <button
                            type="button"
                            onClick={() => setData({ ...data, childRelationshipType: "adopted" })}
                            className={`rounded-lg border p-2.5 text-xs font-semibold transition-all ${data.childRelationshipType === "adopted" ? "border-brand bg-surface-raised text-brand-text shadow-sm" : "border-line bg-surface-raised/70 text-default hover:bg-surface-raised"}`}
                          >
                            Legally Adopted
                          </button>
                          <button
                            type="button"
                            onClick={() => setData({ ...data, childRelationshipType: "stepchild" })}
                            className={`rounded-lg border p-2.5 text-xs font-semibold transition-all ${data.childRelationshipType === "stepchild" ? "border-brand bg-surface-raised text-brand-text shadow-sm" : "border-line bg-surface-raised/70 text-default hover:bg-surface-raised"}`}
                          >
                            Stepchild
                          </button>
                        </div>
                      </div>

                      {/* Question C: Legal & Physical Custody */}
                      <div className="mb-2">
                        <label className="mb-2 block text-xs font-semibold text-strong">
                          C. Will the child reside in the U.S. in the legal and physical custody of
                          the U.S. citizen parent?
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setData({ ...data, childLivesInUSCitizenCustody: true })}
                            className={`rounded-lg border p-2.5 text-xs font-semibold transition-all ${data.childLivesInUSCitizenCustody === true ? "border-brand bg-surface-raised text-brand-text shadow-sm" : "border-line bg-surface-raised/70 text-default hover:bg-surface-raised"}`}
                          >
                            Yes (Custody in U.S.)
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setData({ ...data, childLivesInUSCitizenCustody: false })
                            }
                            className={`rounded-lg border p-2.5 text-xs font-semibold transition-all ${data.childLivesInUSCitizenCustody === false ? "border-brand bg-surface-raised text-brand-text shadow-sm" : "border-line bg-surface-raised/70 text-default hover:bg-surface-raised"}`}
                          >
                            No
                          </button>
                        </div>
                      </div>

                      {/* Real-time Screener Determination Result */}
                      {isChildScreenerAnswered && !isChildExempt && (
                        <div className="animate-in fade-in mt-4 border-t border-brand/25 pt-3 duration-200">
                          <div className="rounded-xl border border-warning/40 bg-surface-raised p-4 shadow-sm">
                            <div className="mb-1.5 flex items-center gap-2">
                              <AlertTriangle className="h-5 w-5 shrink-0 text-warning" />
                              <span className="text-sm font-bold text-warning">
                                Standard Form I-864 Required
                              </span>
                            </div>
                            <p className="mb-2 text-xs leading-relaxed text-default">
                              {data.sponsorStatus !== "citizen"
                                ? "The petitioning parent must be a U.S. citizen for INA Section 320 to apply. Green card holders sponsoring a child must file Form I-864."
                                : data.childRelationshipType === "stepchild"
                                  ? "Under 8 CFR Section 320.1, stepchildren do not acquire automatic citizenship under INA Section 320. Standard Form I-864 and 125% Poverty Guidelines apply."
                                  : data.childAgeBand === "18_20"
                                    ? "Children aged 18 to 20 at admission do not qualify for automatic citizenship under INA Section 320. Standard Form I-864 applies."
                                    : "INA Section 320 requires the child to reside in the legal and physical custody of the U.S. citizen parent. Standard Form I-864 applies."}
                            </p>
                            <p className="text-[11px] font-semibold text-brand-text">
                              Note: As the child of a U.S. citizen, the statutory 3x asset
                              multiplier applies (8 CFR Section 213a.2(c)(2)(iii)(B)).
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Navigation */}
                  <div className="flex gap-[10px]">
                    <button
                      type="button"
                      onClick={() => setStepIdx(1)}
                      className="flex items-center gap-2 rounded-[10px] border-[1.5px] border-[var(--rv-line)] bg-transparent p-[13px_22px] font-medium text-[var(--rv-soft)] hover:border-[var(--rv-soft)]"
                    >
                      <ArrowLeft size={14} /> Back
                    </button>
                    <button
                      type="button"
                      disabled={!isStep2Complete}
                      onClick={() => setStepIdx(3)}
                      style={{
                        backgroundColor: !isStep2Complete ? "var(--line)" : stepColor,
                      }}
                      className={`flex flex-1 items-center justify-center gap-2 rounded-[10px] p-[14px_22px] text-[15px] font-semibold transition-all ${!isStep2Complete ? "cursor-not-allowed text-faint" : "text-white hover:opacity-90"}`}
                    >
                      Continue <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              );
            }

            if (step === 3) {
              if (isExemptChild) {
                return renderFinalPlan(true);
              }

              return (
                <div className="animate-in fade-in slide-in-from-right-4 text-center duration-300">
                  <div
                    className="mb-4 text-[11px] font-semibold tracking-widest uppercase"
                    style={{ color: ink(stepColor) }}
                  >
                    Step 4 of 11
                  </div>
                  <h2 className="mb-6 text-center text-[clamp(22px,3.5vw,28px)] font-black text-[var(--rv-navy)]">
                    Dependents
                  </h2>
                  <div className="mb-8 space-y-6 text-left">
                    <div
                      className="rounded-xl border p-4"
                      style={{
                        backgroundColor: `${COLORS.danger}05`,
                        borderColor: `${COLORS.danger}30`,
                      }}
                    >
                      <label
                        className="mb-2 block text-[12px] font-bold tracking-wider uppercase"
                        style={{ color: ink(COLORS.danger) }}
                      >
                        Your Children
                      </label>
                      <p className="-mt-1 mb-3 text-[12px] leading-relaxed text-subtle">
                        Unmarried children under 21, even if they do not live with you or you do
                        not have custody.
                      </p>
                      <div className="flex items-center gap-4">
                        <button
                          onClick={() =>
                            setData({
                              ...data,
                              numberOfChildren: Math.max(0, data.numberOfChildren - 1),
                            })
                          }
                          className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface-raised"
                        >
                          -
                        </button>
                        <span className="w-12 text-center text-2xl font-bold">
                          {data.numberOfChildren}
                        </span>
                        <button
                          onClick={() =>
                            setData({ ...data, numberOfChildren: data.numberOfChildren + 1 })
                          }
                          style={{ backgroundColor: "#B85467" }}
                          className="flex h-10 w-10 items-center justify-center rounded-lg text-white"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <div
                      className="rounded-xl border p-4"
                      style={{
                        backgroundColor: `${COLORS.danger}05`,
                        borderColor: `${COLORS.danger}30`,
                      }}
                    >
                      <label
                        className="mb-2 block text-[12px] font-bold tracking-wider uppercase"
                        style={{ color: ink(COLORS.danger) }}
                      >
                        Other Tax Dependents
                      </label>
                      <p className="-mt-1 mb-3 text-[12px] leading-relaxed text-subtle">
                        Anyone else you claimed as a dependent on your last federal tax return, for
                        example a parent or an adult child. Do not count your children again here.
                      </p>
                      <div className="flex items-center gap-4">
                        <button
                          onClick={() =>
                            setData({ ...data, taxDependents: Math.max(0, data.taxDependents - 1) })
                          }
                          className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface-raised"
                        >
                          -
                        </button>
                        <span className="w-12 text-center text-2xl font-bold">
                          {data.taxDependents}
                        </span>
                        <button
                          onClick={() =>
                            setData({ ...data, taxDependents: data.taxDependents + 1 })
                          }
                          style={{ backgroundColor: "#B85467" }}
                          className="flex h-10 w-10 items-center justify-center rounded-lg text-white"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-[10px]">
                    <button
                      onClick={() => setStepIdx(2)}
                      className="flex items-center gap-2 rounded-[10px] border-[1.5px] border-[var(--rv-line)] bg-transparent p-[13px_22px] font-medium text-[var(--rv-soft)] hover:border-[var(--rv-soft)]"
                    >
                      <ArrowLeft size={14} /> Back
                    </button>
                    <button
                      onClick={() => setStepIdx(4)}
                      style={{ backgroundColor: "#B85467" }}
                      className="flex flex-1 items-center justify-center gap-2 rounded-[10px] p-[14px_22px] text-[15px] font-semibold text-white transition-all hover:opacity-90"
                    >
                      Continue <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              );
            }

            if (step === 4) {
              return (
                <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                  <div
                    className="mb-4 text-center text-[11px] font-semibold tracking-widest uppercase"
                    style={{ color: ink(stepColor) }}
                  >
                    Step 5 of 11
                  </div>
                  <h2 className="mb-6 text-center text-[clamp(22px,3.5vw,28px)] font-black text-[var(--rv-navy)]">
                    Previous Sponsorships
                  </h2>
                  <p className="mb-6 text-center text-[14px] leading-[1.6] text-[var(--rv-soft)]">
                    Have you filed an I-864 for anyone else who is now a Lawful Permanent Resident?
                  </p>
                  <div className="mb-6 grid grid-cols-2 gap-4 text-center">
                    <button
                      onClick={() => setData({ ...data, hasPreviousSponsorship: true })}
                      className={`rounded-xl border-2 p-4 transition-all ${data.hasPreviousSponsorship === true ? "" : "border-line"}`}
                      style={{
                        borderColor: data.hasPreviousSponsorship === true ? "#0d7377" : undefined,
                        backgroundColor:
                          data.hasPreviousSponsorship === true ? `${COLORS.joint}10` : undefined,
                      }}
                    >
                      Yes
                    </button>
                    <button
                      onClick={() =>
                        setData({
                          ...data,
                          hasPreviousSponsorship: false,
                          previousSponsoredCount: 0,
                        })
                      }
                      className={`rounded-xl border-2 p-4 transition-all ${data.hasPreviousSponsorship === false ? "" : "border-line"}`}
                      style={{
                        borderColor: data.hasPreviousSponsorship === false ? "#0d7377" : undefined,
                        backgroundColor:
                          data.hasPreviousSponsorship === false ? `${COLORS.joint}10` : undefined,
                      }}
                    >
                      No
                    </button>
                  </div>
                  {data.hasPreviousSponsorship && (
                    <div className="animate-in zoom-in-95 mb-6 duration-200">
                      <label className="mb-2 block text-[12px] font-bold tracking-wider text-[var(--rv-muted)] uppercase">
                        How many people?
                      </label>
                      <div className="flex items-center justify-center gap-4">
                        <button
                          onClick={() =>
                            setData({
                              ...data,
                              previousSponsoredCount: Math.max(0, data.previousSponsoredCount - 1),
                            })
                          }
                          className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface-raised"
                        >
                          -
                        </button>
                        <span className="w-12 text-center text-2xl font-bold">
                          {data.previousSponsoredCount}
                        </span>
                        <button
                          onClick={() =>
                            setData({
                              ...data,
                              previousSponsoredCount: data.previousSponsoredCount + 1,
                            })
                          }
                          style={{ backgroundColor: "#0d7377" }}
                          className="flex h-10 w-10 items-center justify-center rounded-lg text-white"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="flex gap-[10px]">
                    <button
                      onClick={() => setStepIdx(3)}
                      className="flex items-center gap-2 rounded-[10px] border-[1.5px] border-[var(--rv-line)] bg-transparent p-[13px_22px] font-medium text-[var(--rv-soft)] hover:border-[var(--rv-soft)]"
                    >
                      <ArrowLeft size={14} /> Back
                    </button>
                    <button
                      disabled={data.hasPreviousSponsorship === null}
                      onClick={() => setStepIdx(5)}
                      style={{
                        backgroundColor:
                          data.hasPreviousSponsorship === null ? "var(--line)" : "#0d7377",
                      }}
                      className={`flex flex-1 items-center justify-center gap-2 rounded-[10px] p-[14px_22px] text-[15px] font-semibold transition-all ${data.hasPreviousSponsorship === null ? "cursor-not-allowed text-faint" : "text-white hover:opacity-90"}`}
                    >
                      Continue <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              );
            }

            if (step === 5) {
              return (
                <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                  <div
                    className="mb-4 text-center text-[11px] font-semibold tracking-widest uppercase"
                    style={{ color: ink(stepColor) }}
                  >
                    Step 6 of 11
                  </div>
                  <h2 className="mb-4 text-center text-[clamp(22px,3.5vw,28px)] font-black text-[var(--rv-navy)]">
                    Who are you Sponsoring?
                  </h2>
                  <p className="mb-6 text-center text-[14px] leading-[1.6] text-[var(--rv-soft)]">
                    Select all who are immigrating in this application.
                  </p>
                  <div className="mb-8 space-y-4">
                    <div
                      className="bg-opacity-10 flex items-center gap-4 rounded-xl border p-4"
                      style={{
                        backgroundColor: `${COLORS.primary}10`,
                        borderColor: `${COLORS.primary}30`,
                      }}
                    >
                      <Check className="h-6 w-6" style={{ color: ink(COLORS.primary) }} />
                      <div className="text-left">
                        <p className="font-semibold" style={{ color: ink(COLORS.primary) }}>
                          Main Applicant
                        </p>
                        <p className="text-xs text-subtle">
                          The primary person being sponsored.
                        </p>
                      </div>
                    </div>
                    {/* The applicant's spouse is a separate intending immigrant only when the
                        applicant is not themself the spouse (IR-1). For F-4 and other family
                        preference cases the spouse immigrates on the same petition and counts. */}
                    {data.beneficiaryRelationship !== "spouse" &&
                      data.relationshipToApplicant?.toLowerCase() !== "spouse" && (
                        <button
                          type="button"
                          onClick={() =>
                            setData({ ...data, currentSponsoredSpouse: !data.currentSponsoredSpouse })
                          }
                          aria-pressed={data.currentSponsoredSpouse}
                          className={`flex w-full items-center gap-4 rounded-xl border-2 p-4 text-left transition-all ${data.currentSponsoredSpouse ? "" : "border-line bg-surface-raised hover:bg-surface-sunken"}`}
                          style={
                            data.currentSponsoredSpouse
                              ? {
                                  backgroundColor: `${COLORS.primary}10`,
                                  borderColor: `${COLORS.primary}30`,
                                }
                              : undefined
                          }
                        >
                          <Heart
                            className="h-6 w-6"
                            style={{ color: data.currentSponsoredSpouse ? COLORS.primary : "var(--text-faint)" }}
                          />
                          <div className="text-left">
                            <p className="font-semibold text-strong">Applicant&apos;s Spouse</p>
                            <p className="text-xs text-subtle">
                              Immigrating with the applicant, or within 6 months.
                            </p>
                          </div>
                        </button>
                      )}
                    <div className="rounded-xl border-2 border-line bg-surface-raised p-4">
                      <p className="mb-2 font-semibold text-strong">Applicant's Children</p>
                      <div className="flex items-center gap-4">
                        <button
                          onClick={() =>
                            setData({
                              ...data,
                              currentSponsoredChildren: Math.max(
                                0,
                                data.currentSponsoredChildren - 1
                              ),
                            })
                          }
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-sunken"
                        >
                          -
                        </button>
                        <span className="w-8 text-center text-xl font-bold">
                          {data.currentSponsoredChildren}
                        </span>
                        <button
                          onClick={() =>
                            setData({
                              ...data,
                              currentSponsoredChildren: data.currentSponsoredChildren + 1,
                            })
                          }
                          style={{ backgroundColor: COLORS.primary }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-white"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-[10px]">
                    <button
                      onClick={() => setStepIdx(4)}
                      className="flex items-center gap-2 rounded-[10px] border-[1.5px] border-[var(--rv-line)] bg-transparent p-[13px_22px] font-medium text-[var(--rv-soft)] hover:border-[var(--rv-soft)]"
                    >
                      <ArrowLeft size={14} /> Back
                    </button>
                    <button
                      onClick={() => setStepIdx(6)}
                      style={{ backgroundColor: stepColor }}
                      className="flex flex-1 items-center justify-center gap-2 rounded-[10px] p-[14px_22px] text-[15px] font-semibold text-white transition-all hover:opacity-90"
                    >
                      Continue <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              );
            }

            if (step === 6) {
              return (
                <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                  <div
                    className="mb-4 text-center text-[11px] font-semibold tracking-widest uppercase"
                    style={{ color: ink(stepColor) }}
                  >
                    Step 7 of 11
                  </div>

                  <h2 className="mb-6 text-center text-[clamp(22px,3.5vw,28px)] font-black text-[var(--rv-navy)]">
                    Income Details
                  </h2>

                  <div className="mb-8 space-y-8">
                    {/* SINGLE INPUT ONLY */}
                    <div
                      className="rounded-2xl border-2 p-6"
                      style={{
                        backgroundColor: `${COLORS.secondary}05`,
                        borderColor: `${COLORS.secondary}30`,
                      }}
                    >
                      <label
                        className="mb-2 block text-[12px] font-black tracking-wider uppercase"
                        style={{ color: ink(COLORS.secondary) }}
                      >
                        Current Annual Income (AGI)
                      </label>

                      <div className="relative">
                        <span className="absolute top-1/2 left-4 -translate-y-1/2 text-2xl font-bold text-faint">
                          $
                        </span>

                        <input
                          type="number"
                          value={data.currentAnnualIncome || ""}
                          onChange={(e) =>
                            setData({
                              ...data,
                              currentAnnualIncome: parseInt(e.target.value) || 0,
                              agi: parseInt(e.target.value) || 0, // sync AGI automatically
                            })
                          }
                          className="focus:border-primary w-full rounded-xl border-2 border-line bg-surface-raised py-4 pr-4 pl-8 text-2xl font-bold transition-all outline-none"
                          placeholder="0"
                        />
                      </div>

                      {/* UPDATED DESCRIPTION */}
                      <p className="mt-2 text-[11px] text-subtle">
                        Adjusted Gross Income (AGI), Line 11 of your most recent IRS Form 1040.
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-[10px]">
                    <button
                      onClick={() => setStepIdx(5)}
                      className="flex items-center gap-2 rounded-[10px] border-[1.5px] border-[var(--rv-line)] bg-transparent p-[13px_22px] font-medium text-[var(--rv-soft)] hover:border-[var(--rv-soft)]"
                    >
                      <ArrowLeft size={14} /> Back
                    </button>

                    <button
                      onClick={() => setStepIdx(7)}
                      style={{ backgroundColor: COLORS.primary }}
                      className="flex flex-1 items-center justify-center gap-2 rounded-[10px] p-[14px_22px] text-[15px] font-semibold text-white transition-all hover:opacity-90"
                    >
                      Continue <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              );
            }

            if (step === 7) {
              return (
                <ResultGate
                  feature="sponsorship_calc"
                  planTier={effectiveTier}
                  standaloneToolId={isJourney ? undefined : "sponsorship-calculator"}
                >
                  <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                    <div
                      className="mb-4 text-center text-[11px] font-semibold tracking-widest uppercase"
                      style={{ color: ink(COLORS.primary) }}
                    >
                      Step 8 of 11
                    </div>
                    <h2 className="mb-6 text-center text-[clamp(22px,3.5vw,28px)] font-black text-[var(--rv-navy)]">
                      Initial Status
                    </h2>

                    <div
                      className={`mb-6 rounded-2xl border-2 p-6`}
                      style={{
                        backgroundColor: result.isEligible
                          ? `${COLORS.secondary}20`
                          : `${COLORS.danger}20`,
                        borderColor: result.isEligible ? COLORS.secondary : COLORS.danger,
                      }}
                    >
                      <div className="mb-4 flex items-center justify-between">
                        <span className="text-[12px] font-bold tracking-wider text-subtle uppercase">
                          Current Standing
                        </span>
                        <span
                          className="rounded-full px-3 py-1 text-[11px] font-bold uppercase"
                          style={{
                            backgroundColor: result.isEligible ? COLORS.secondary : COLORS.danger,
                            color: "white",
                          }}
                        >
                          {result.isEligible ? "Qualified" : "Shortfall"}
                        </span>
                      </div>
                      <div className="mb-1 text-3xl font-black text-strong">
                        ${(result.primaryIncome ?? 0).toLocaleString()} / $
                        {(result.requiredIncome ?? 0).toLocaleString()}
                      </div>
                      <p className="text-[13px] font-medium text-subtle">
                        {result.petitionerQualifies
                          ? "Based on your income and household size, you meet the requirement."
                          : result.qualifiesVia === "joint_sponsor"
                            ? `You are $${(result.shortfall ?? 0).toLocaleString()} below the threshold, but a joint sponsor meets the requirement on their own income.`
                            : `You are $${(result.shortfall ?? 0).toLocaleString()} below the threshold.`}
                      </p>
                    </div>

                    <div className="mb-8 flex flex-col items-start justify-between gap-2 border-b border-line/60 px-1 pb-4 text-[12px] text-[var(--rv-muted)] sm:flex-row sm:items-center">
                      <span>
                        Poverty guidelines last updated: <strong>March 1, 2026</strong>
                      </span>
                      <a
                        href={I864P_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 font-semibold transition-all hover:underline hover:opacity-85"
                        style={{ color: ink(COLORS.primary) }}
                      >
                        Official USCIS I-864P Guidelines &rarr;
                      </a>
                    </div>

                    <div className="mb-8 space-y-4">
                      <p className="text-[14px] font-bold text-strong">
                        Do you need to add support?
                      </p>
                      <button
                        onClick={() => setStepIdx(8)}
                        className="hover:border-primary group flex w-full items-center justify-between rounded-2xl border-2 border-dashed border-line-strong bg-surface p-6 text-left transition-all"
                      >
                        <div>
                          <p className="font-bold text-strong">Add Support Income</p>
                          <p className="text-xs text-subtle">
                            Household members or Joint sponsors.
                          </p>
                        </div>
                        <Plus size={24} className="group-hover:text-primary text-faint" />
                      </button>
                      {!result.isEligible && (
                        <button
                          onClick={() => setStepIdx(9)}
                          className="hover:border-primary group flex w-full items-center justify-between rounded-2xl border-2 border-dashed border-line-strong bg-surface p-6 text-left transition-all"
                        >
                          <div>
                            <p className="font-bold text-strong">More Options / What-if</p>
                            <p className="text-xs text-subtle">
                              Substitute sponsor, Assets, or Self-petition.
                            </p>
                          </div>
                          <AlertTriangle
                            size={24}
                            className="text-faint group-hover:text-warning"
                          />
                        </button>
                      )}
                    </div>

                    <div className="flex gap-[10px]">
                      <button
                        onClick={() => setStepIdx(6)}
                        className="flex items-center gap-2 rounded-[10px] border-[1.5px] border-[var(--rv-line)] bg-transparent p-[13px_22px] font-medium text-[var(--rv-soft)] hover:border-[var(--rv-soft)]"
                      >
                        <ArrowLeft size={14} /> Back
                      </button>
                      <button
                        onClick={() => setStepIdx(10)}
                        style={{ backgroundColor: COLORS.primary }}
                        className="flex flex-1 items-center justify-center gap-2 rounded-[10px] p-[14px_22px] text-[15px] font-semibold text-white transition-all hover:opacity-90"
                      >
                        View Final Plan <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>
                </ResultGate>
              );
            }

            if (step === 8) {
              return (
                <ResultGate
                  feature="sponsorship_calc"
                  planTier={effectiveTier}
                  standaloneToolId={isJourney ? undefined : "sponsorship-calculator"}
                >
                  <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                    <div
                      className="mb-4 text-center text-[11px] font-semibold tracking-widest uppercase"
                      style={{ color: ink(stepColor) }}
                    >
                      Step 9 of 11
                    </div>
                    <h2 className="mb-6 text-center text-[clamp(22px,3.5vw,28px)] font-black text-[var(--rv-navy)]">
                      Support Resources
                    </h2>

                    <div className="mb-8 space-y-6 text-left">
                      <div
                        className="overflow-hidden rounded-2xl border-2"
                        style={{
                          borderColor: `${COLORS.household}40`,
                          backgroundColor: `${COLORS.household}05`,
                        }}
                      >
                        <div
                          className="flex items-center justify-between p-4"
                          style={{ backgroundColor: `${COLORS.household}15` }}
                        >
                          <div className="flex items-center gap-2">
                            <Home size={18} style={{ color: ink(COLORS.household) }} />
                            <span className="font-bold text-strong">Household Members</span>
                          </div>
                          <button
                            onClick={addHouseholdMember}
                            style={{ backgroundColor: COLORS.household }}
                            className="rounded-lg p-1.5 px-4 text-xs font-bold text-white shadow-xs transition-all hover:opacity-90 active:scale-95"
                          >
                            + Add
                          </button>
                        </div>
                        <div className="space-y-3 p-4">
                          {data.householdMembers.length === 0 ? (
                            <p className="py-2 text-center text-xs font-medium text-faint italic">
                              No members added
                            </p>
                          ) : (
                            data.householdMembers.map((m: any) => (
                              <div
                                key={m.id}
                                className="rounded-xl border border-line bg-surface-raised p-4 shadow-sm"
                              >
                                <div className="mb-3 flex gap-2">
                                  <CustomDropdown
                                    value={m.relationship}
                                    onChange={(value) =>
                                      updateHouseholdMember(m.id, { relationship: value })
                                    }
                                    options={[
                                      { value: "", label: "Relationship..." },
                                      { value: "Spouse", label: "Spouse" },
                                      { value: "Child", label: "Child" },
                                      { value: "Parent", label: "Parent" },
                                      { value: "Sibling", label: "Sibling" },
                                      {
                                        value: "Other Living in Household",
                                        label: "Other Relative",
                                      },
                                    ]}
                                    placeholder="Relationship..."
                                    className="flex-1 [&_button]:w-full [&_button]:min-w-0 [&_button]:bg-surface"
                                  />
                                  <button
                                    onClick={() => removeHouseholdMember(m.id)}
                                    className="rounded-lg p-2 text-danger/50 hover:bg-danger-soft"
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                </div>
                                <input
                                  type="number"
                                  value={m.annualIncome || ""}
                                  onChange={(e) =>
                                    updateHouseholdMember(m.id, {
                                      annualIncome: parseInt(e.target.value) || 0,
                                    })
                                  }
                                  className="w-full rounded-lg border-2 border-line/60 p-3 text-lg font-black text-strong"
                                  placeholder="$ Income"
                                />
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      <div
                        className="overflow-hidden rounded-2xl border-2"
                        style={{
                          borderColor: `${COLORS.joint}40`,
                          backgroundColor: `${COLORS.joint}05`,
                        }}
                      >
                        <div
                          className="flex items-center justify-between p-4"
                          style={{ backgroundColor: `${COLORS.joint}15` }}
                        >
                          <div className="flex items-center gap-2">
                            <UserPlus size={18} style={{ color: ink(COLORS.joint) }} />
                            <span className="font-bold text-strong">Joint Sponsors</span>
                          </div>
                          <button
                            onClick={addJointSponsor}
                            disabled={data.jointSponsors.length >= MAX_JOINT_SPONSORS}
                            style={{ backgroundColor: COLORS.joint }}
                            className="rounded-lg p-1.5 px-4 text-xs font-bold text-white shadow-xs transition-all hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            + Add
                          </button>
                        </div>
                        <p className="px-4 pt-3 text-[12px] leading-relaxed text-subtle">
                          A joint sponsor must meet the requirement on their own income. It is not
                          added to yours. At most two joint sponsors.
                        </p>
                        <div className="space-y-3 p-4">
                          {data.jointSponsors.length === 0 ? (
                            <p className="py-2 text-center text-xs font-medium text-faint italic">
                              No joint sponsors added
                            </p>
                          ) : (
                            data.jointSponsors.map((s: any, sIdx: number) => (
                              <div
                                key={s.id}
                                className="rounded-xl border border-line bg-surface-raised p-4 shadow-sm"
                              >
                                <input
                                  type="text"
                                  value={s.name}
                                  onChange={(e) =>
                                    updateJointSponsor(s.id, { name: e.target.value })
                                  }
                                  placeholder="Sponsor Name"
                                  className="mb-2 w-full rounded-lg border-2 border-line/60 bg-surface p-2 text-sm"
                                />
                                <div className="flex gap-2">
                                  <input
                                    type="number"
                                    value={s.annualIncome || ""}
                                    onChange={(e) =>
                                      updateJointSponsor(s.id, {
                                        annualIncome: parseInt(e.target.value) || 0,
                                      })
                                    }
                                    className="flex-1 rounded-lg border-2 border-line/60 p-3 text-lg font-black text-strong"
                                    placeholder="$ Income"
                                  />
                                  <button
                                    onClick={() => removeJointSponsor(s.id)}
                                    className="rounded-lg p-3 text-danger/50 hover:bg-danger-soft"
                                  >
                                    <Trash2 size={18} />
                                  </button>
                                </div>
                                <label className="mt-2 flex items-center justify-between gap-3 text-[12px] text-subtle">
                                  <span>People in their own household, including them</span>
                                  <input
                                    type="number"
                                    min={1}
                                    value={s.ownHouseholdSize || 1}
                                    onChange={(e) =>
                                      updateJointSponsor(s.id, {
                                        ownHouseholdSize: Math.max(1, parseInt(e.target.value) || 1),
                                      })
                                    }
                                    className="w-20 rounded-lg border-2 border-line bg-surface-raised p-2 text-center text-sm font-bold text-strong"
                                  />
                                </label>
                                {(() => {
                                  const js = result?.jointSponsorResults?.[sIdx];
                                  if (!js || js.income <= 0) return null;
                                  return (
                                    <p
                                      className="mt-2 text-[12px] font-semibold"
                                      style={{ color: js.qualifies ? COLORS.primary : COLORS.danger }}
                                    >
                                      {js.qualifies
                                        ? `Qualifies alone (needs $${js.requiredIncome.toLocaleString()} for a household of ${js.householdSize})`
                                        : `Needs $${js.requiredIncome.toLocaleString()} on their own for a household of ${js.householdSize}`}
                                    </p>
                                  );
                                })()}
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-[10px]">
                      <button
                        onClick={() => setStepIdx(7)}
                        className="flex items-center gap-2 rounded-[10px] border-[1.5px] border-[var(--rv-line)] bg-transparent p-[13px_22px] font-medium text-[var(--rv-soft)] hover:border-[var(--rv-soft)]"
                      >
                        <ArrowLeft size={14} /> Back
                      </button>
                      <button
                        onClick={() => setStepIdx(9)}
                        style={{ backgroundColor: COLORS.primary }}
                        className="flex flex-1 items-center justify-center gap-2 rounded-[10px] p-[14px_22px] text-[15px] font-semibold text-white shadow-md transition-all hover:opacity-90 hover:shadow-lg active:scale-[0.99]"
                      >
                        Continue <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>
                </ResultGate>
              );
            }

            if (step === 9) {
              return (
                <ResultGate
                  feature="sponsorship_calc"
                  planTier={effectiveTier}
                  standaloneToolId={isJourney ? undefined : "sponsorship-calculator"}
                >
                  <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                    <div
                      className="mb-4 text-center text-[11px] font-semibold tracking-widest uppercase"
                      style={{ color: ink(COLORS.primary) }}
                    >
                      Step 10 of 11
                    </div>
                    <h2 className="mb-6 text-center text-[clamp(22px,3.5vw,28px)] font-black text-[var(--rv-navy)]">
                      Alternative Options
                    </h2>

                    <div className="mb-8 space-y-4">
                      {/* Assets Option */}
                      <div className="overflow-hidden rounded-xl border-2 border-line">
                        <div
                          className="flex cursor-pointer items-center justify-between bg-surface p-4"
                          onClick={() => toggleOption("assets")}
                        >
                          <div className="flex items-center gap-2">
                            <DollarSign size={18} style={{ color: ink(COLORS.secondary) }} />
                            <span className="font-bold text-strong">
                              Use Assets (Property/Savings)
                            </span>
                          </div>
                          {expandedOptions.assets ? (
                            <ChevronUp size={20} />
                          ) : (
                            <ChevronDown size={20} />
                          )}
                        </div>
                        {expandedOptions.assets && (
                          <div className="animate-in slide-in-from-top-2 bg-surface-raised p-4 duration-200">
                            <p className="mb-4 text-xs text-subtle">
                              You can use 1/3 (spouse/child of USC) or 1/5 of asset value to meet
                              the requirement.
                            </p>
                            <div className="relative">
                              <span className="absolute top-1/2 left-3 -translate-y-1/2 font-bold text-faint">
                                $
                              </span>
                              <input
                                type="number"
                                value={data.assetValue || ""}
                                onChange={(e) =>
                                  setData({ ...data, assetValue: parseInt(e.target.value) || 0 })
                                }
                                className="w-full rounded-lg border-2 border-line/60 p-3 pl-8 text-lg"
                                placeholder="Total Asset Value"
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Substitute Sponsor Option */}
                      <div className="overflow-hidden rounded-xl border-2 border-line">
                        <div
                          className="flex cursor-pointer items-center justify-between bg-surface p-4"
                          onClick={() => toggleOption("substitute")}
                        >
                          <div className="flex items-center gap-2">
                            <Heart size={18} style={{ color: ink(COLORS.danger) }} />
                            <span className="font-bold text-strong">Substitute Sponsor</span>
                          </div>
                          {expandedOptions.substitute ? (
                            <ChevronUp size={20} />
                          ) : (
                            <ChevronDown size={20} />
                          )}
                        </div>
                        {expandedOptions.substitute && (
                          <div className="bg-surface-raised p-4">
                            <p className="mb-3 text-xs text-subtle">
                              If the original petitioner has passed away.
                            </p>
                            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
                              <input
                                type="checkbox"
                                checked={data.sponsorDeceased}
                                onChange={() =>
                                  setData({ ...data, sponsorDeceased: !data.sponsorDeceased })
                                }
                                className="h-4 w-4 rounded"
                              />
                              The Petitioner is Deceased
                            </label>
                          </div>
                        )}
                      </div>

                      {/* Self-Petition Option */}
                      <div className="overflow-hidden rounded-xl border-2 border-line">
                        <div
                          className="flex cursor-pointer items-center justify-between bg-surface p-4"
                          onClick={() => toggleOption("self")}
                        >
                          <div className="flex items-center gap-2">
                            <Shield size={18} style={{ color: ink(COLORS.primary) }} />
                            <span className="font-bold text-strong">
                              Self-Petition Categories
                            </span>
                          </div>
                          {expandedOptions.self ? (
                            <ChevronUp size={20} />
                          ) : (
                            <ChevronDown size={20} />
                          )}
                        </div>
                        {expandedOptions.self && (
                          <div className="space-y-3 bg-surface-raised p-4">
                            <label className="flex cursor-pointer items-center gap-2 text-sm">
                              <input
                                type="checkbox"
                                checked={data.isVAWA}
                                onChange={() => setData({ ...data, isVAWA: !data.isVAWA })}
                              />{" "}
                              VAWA Self-petitioner
                            </label>
                            <label className="flex cursor-pointer items-center gap-2 text-sm">
                              <input
                                type="checkbox"
                                checked={data.isWidow}
                                onChange={() => setData({ ...data, isWidow: !data.isWidow })}
                              />{" "}
                              Widow(er) of US Citizen
                            </label>
                            <label className="flex cursor-pointer items-center gap-2 text-sm">
                              <input
                                type="checkbox"
                                checked={data.isSpecialImmigrant}
                                onChange={() =>
                                  setData({ ...data, isSpecialImmigrant: !data.isSpecialImmigrant })
                                }
                              />{" "}
                              Special Immigrant
                            </label>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-[10px]">
                      <button
                        onClick={() => setStepIdx(7)}
                        className="flex items-center gap-2 rounded-[10px] border-[1.5px] border-[var(--rv-line)] bg-transparent p-[13px_22px] font-medium text-[var(--rv-soft)] hover:border-[var(--rv-soft)]"
                      >
                        <ArrowLeft size={14} /> Back
                      </button>
                      <button
                        onClick={() => setStepIdx(10)}
                        style={{ backgroundColor: COLORS.primary }}
                        className="flex flex-1 items-center justify-center gap-2 rounded-[10px] p-[14px_22px] text-[15px] font-semibold text-white transition-all hover:opacity-90"
                      >
                        View Results <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>
                </ResultGate>
              );
            }

            if (step === 10) {
              return renderFinalPlan(isExemptChild);
            }
          })()}
        </div>
      </div>
    </div>
  );
}
