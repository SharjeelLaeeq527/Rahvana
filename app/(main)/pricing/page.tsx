"use client";
import Header from "../../components/headers/Header";

import React, { useEffect, useRef, useState, useMemo, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import CheckoutButton from "@/app/components/payment/CheckoutButton";
import Link from "next/link";
import {
  Zap,
  Users,
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ShoppingCart,
  X,
  AlertTriangle,
  CheckCircle2,
  Minus,
  Plus,
  Heart,
  ChevronDown,
  Info,
} from "lucide-react";
import RahvanaCoin from "@/components/wallet/RahvanaCoin";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { createClient } from "@/lib/supabase/client";
import { E, msg, errorCode } from "@/lib/errors";
import { VISA_CATEGORIES, HELPER_DATA, COMPARISON_GROUPS, ADDONS, FAQS } from "./data/pricing";
import type { PlanData } from "./data/pricing";
import ResourceToolCard from "@/components/pricing/ResourceToolCard";
import { ExplorerJourneyCard } from "@/app/(tools)/(visa)/visa-category/components/journey-explorer-card";
import {
  EXPLORER_CARDS,
  type ExplorerJourneyCard as ExplorerJourneyCardType,
} from "@/app/(tools)/(visa)/visa-category/data/journeys";
import { useToast } from "@/app/components/shared/ToastProvider";
import { JourneyPlanBadge } from "@/app/components/shared/JourneyPlanBadge";
import { CustomDropdown, type DropdownOption } from "@/app/components/shared/CustomDropdown";
import { useCandidate } from "@/app/context/CandidateContext";
import { useWallet } from "@/app/context/WalletContext";
import {
  isMultiCandidateCategory,
  getBaseVisaCategory,
} from "@/lib/candidate/candidateSyncService";
import {
  canonicalJourneyKey,
  candidateIdNumber,
  getCandidateSlot,
  getJourneyKeyForCandidate,
  isCategoryPrimary,
  journeyKeyForSlot,
  parseJourneyKey,
  poolMembers,
} from "@/lib/candidate/candidateKeys";
import {
  calculateSubscriptionCycle,
  calculateUpgradeSchedule,
  type UpgradeScheduleResult,
} from "@/lib/pricing/upgradeScheduleService";
import {
  ON_SALE_VISA_IDS,
  getCandidateTerminology,
  isJourneyPricePending,
} from "@/lib/pricing/journeyCategories";
import { journeyBaseCategory } from "@/lib/journey/journeyConfig";
import { primaryCandidateDefaults } from "@/lib/candidate/categoryDefaults";

/* ===========================================================================
   TIER VISUAL CONFIG
   =========================================================================== */
const TIER = {
  basic: {
    cardBg: "bg-gradient-to-br from-[#e8f5f1] to-[#cce9df] dark:from-[var(--pg-green-bg)] dark:to-[var(--pg-green-bg)]",
    border: "border-[#92ccbc] dark:border-[var(--pg-green-line)]",
    selBorder: "border-[#0d7a5c] dark:border-[var(--pg-green-ink)]",
    textAccent: "text-[#0d7a5c] dark:text-[var(--pg-green-ink)]",
    badgeBg: "bg-[#aed9ca] dark:bg-[var(--pg-green-soft)]",
    badgeText: "text-[#065e42] dark:text-[var(--pg-green-ink)]",
    checkCol: "text-[#0d7a5c] dark:text-[var(--pg-green-ink)]",
    btn: "bg-[#0d7a5c] hover:bg-[#0a6048] text-white",
    btnOut: "border border-[#92ccbc] text-[#0d7a5c] hover:bg-[#aed9ca]/50 bg-transparent dark:border-[var(--pg-green-line)] dark:text-[var(--pg-green-ink)] dark:hover:bg-[var(--pg-green-soft)]",
    ring: "ring-2 ring-[#0d7a5c]/20",
    glow: "[box-shadow:0_16px_52px_rgba(13,122,92,0.15)]",
  },
  premium: {
    cardBg: "bg-gradient-to-br from-[#ede8f8] to-[#d9d0f2] dark:from-[var(--pg-violet-bg)] dark:to-[var(--pg-violet-bg)]",
    border: "border-[#b5a5e3] dark:border-[var(--pg-violet-line)]",
    selBorder: "border-[#5c2db8] dark:border-[var(--pg-violet-ink)]",
    textAccent: "text-[#5c2db8] dark:text-[var(--pg-violet-ink)]",
    badgeBg: "bg-[#c4b6ed] dark:bg-[var(--pg-violet-soft)]",
    badgeText: "text-[#471e9c] dark:text-[var(--pg-violet-ink)]",
    checkCol: "text-[#5c2db8] dark:text-[var(--pg-violet-ink)]",
    btn: "bg-[#5c2db8] hover:bg-[#4b22a3] text-white",
    btnOut: "border border-[#b5a5e3] text-[#5c2db8] hover:bg-[#c4b6ed]/50 bg-transparent dark:border-[var(--pg-violet-line)] dark:text-[var(--pg-violet-ink)] dark:hover:bg-[var(--pg-violet-soft)]",
    ring: "ring-2 ring-[#5c2db8]/20",
    glow: "[box-shadow:0_16px_52px_rgba(92,45,184,0.15)]",
  },
  executive: {
    cardBg: "bg-gradient-to-br from-[#fdf4e2] to-[#f1dea8] dark:from-[var(--pg-amber-bg)] dark:to-[var(--pg-amber-bg)]",
    border: "border-[#d9ba6e] dark:border-[var(--pg-amber-line)]",
    selBorder: "border-[#b45309] dark:border-[var(--pg-amber-ink)]",
    textAccent: "text-[#b45309] dark:text-[var(--pg-amber-ink)]",
    badgeBg: "bg-[#e8c96c] dark:bg-[var(--pg-amber-soft)]",
    badgeText: "text-[#8a3f07] dark:text-[var(--pg-amber-ink)]",
    checkCol: "text-[#b45309] dark:text-[var(--pg-amber-ink)]",
    btn: "bg-[#b45309] hover:bg-[#9c4808] text-white",
    btnOut: "border border-[#d9ba6e] text-[#b45309] hover:bg-[#e8c96c]/50 bg-transparent dark:border-[var(--pg-amber-line)] dark:text-[var(--pg-amber-ink)] dark:hover:bg-[var(--pg-amber-soft)]",
    ring: "ring-2 ring-[#b45309]/20",
    glow: "[box-shadow:0_16px_52px_rgba(180,83,9,0.15)]",
  },
};
type TierKey = keyof typeof TIER;

/* ===========================================================================
   VISA CATEGORY AVAILABILITY
   ===========================================================================
   Only categories on sale are selectable in the UI, even though more exist in
   VISA_CATEGORIES (data/pricing.ts). The list comes from JOURNEY_SALE_CATEGORIES
   (lib/pricing/journeyCategories.ts), which checkout enforces too. */
const AVAILABLE_VISA_IDS: readonly string[] = ON_SALE_VISA_IDS;

/* ===========================================================================
   RESOURCE TABS
   ===========================================================================
   Standalone resources are split into three tabs by `kind` (tools | services |
   guides), mirroring the /resources page. They are not sold here: tools and guides
   unlock with wallet credits on their own page and services are paid per booking,
   so this page only sells journey plans and these tabs link to the resources. */
type ResourceMode = "tools" | "services" | "guides";

// The add-on cart this page used to keep. Removed on load so a cart left over from
// before can never ride along with a plan checkout.
const LEGACY_CART_STORAGE_KEY = "rahvana_pricing_cart_addons";

type ResourceTabInfo = { label: string; sub: string; heading: string; blurb: string };

// Product decision: the pricing page now shows Journey Plans only. The Tools /
// Guides / Services tabs (and their deep-links) are hidden — set back to true to
// bring the individual-resource purchase tabs back. Relevant code is kept, gated.
const SHOW_INDIVIDUAL_RESOURCE_TABS = false;

const RESOURCE_TABS: Record<ResourceMode, ResourceTabInfo> = {
  tools: {
    label: "Tools",
    sub: "Self-serve tools",
    heading: "Individual tools",
    blurb:
      "Self-serve tools you can use without a journey plan. Unlock each one once with credits.",
  },
  services: {
    label: "Services",
    sub: "Expert help",
    heading: "Expert services",
    blurb:
      "Human-delivered help when you want a specialist on your case. Paid with credits per request.",
  },
  guides: {
    label: "Guides",
    sub: "Step-by-step guides",
    heading: "Document guides",
    blurb:
      "Country-specific, step-by-step guides for each required document. Unlock each one once with credits.",
  },
};

/* ===========================================================================
   SVG HELPERS
   =========================================================================== */
function IconCheck({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      className={className}
      style={style}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 10l4 4 8-8" />
    </svg>
  );
}

function IconX({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={className}
      style={style}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M15 5L5 15M5 5l10 10" />
    </svg>
  );
}
function IcoChevron({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={className}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m5 7 5 6 5-6" />
    </svg>
  );
}
function IcoTableCompare({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={className}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="2" y="4" width="6" height="12" rx="1" />
      <rect x="12" y="4" width="6" height="12" rx="1" />
    </svg>
  );
}
function IcoInfo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className={className}
      strokeLinecap="round"
    >
      <circle cx="8" cy="8" r="6.5" />
      <line x1="8" y1="7" x2="8" y2="10.5" />
      <circle cx="8" cy="5.5" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

/* ===========================================================================
   COMPARISON CELL
   =========================================================================== */
function ComparisonCell({ value, planId }: { value: string; planId?: string }) {
  const v = value.trim();
  const tc = planId && planId in TIER ? TIER[planId as TierKey] : null;
  const checkColor = tc ? tc.checkCol : "text-primary";

  if (v === "Included" || v === "Unlimited") {
    return <IconCheck className={`${checkColor} mx-auto h-4 w-4 shrink-0 sm:h-5 sm:w-5`} />;
  }
  if (v === "Not Included") {
    return <IconX className="mx-auto h-4 w-4 shrink-0 text-red-500 sm:h-5 sm:w-5" />;
  }
  if (v === "") {
    return (
      <span className="text-muted-foreground/30 block text-center text-base leading-none font-bold select-none sm:text-xl">
        —
      </span>
    );
  }
  if (/included/i.test(v) && v !== "Included") {
    return (
      <span
        className={`mx-auto inline-flex items-center justify-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[9.5px] leading-tight font-bold sm:gap-1 sm:px-2.5 sm:py-1 sm:text-[11px] ${
          tc
            ? `${tc.badgeBg} ${tc.badgeText} border-transparent`
            : "bg-primary/10 text-primary border-primary/20"
        }`}
      >
        <IconCheck className={`h-2.5 w-2.5 shrink-0 sm:h-3 sm:w-3 ${tc ? tc.checkCol : ""}`} /> {v}
      </span>
    );
  }
  if (/add on/i.test(v)) {
    return (
      <span className="mx-auto inline-flex items-center justify-center rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9.5px] leading-tight font-bold text-amber-700 sm:px-2.5 sm:py-1 sm:text-[10.5px] dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-400">
        {v}
      </span>
    );
  }
  return (
    <span className="bg-muted text-muted-foreground border-border inline-block rounded-full border px-1.5 py-0.5 text-[9.5px] leading-tight font-bold sm:px-2.5 sm:py-1 sm:text-[11px]">
      {v}
    </span>
  );
}

/* ===========================================================================
   COMPARE MODAL
   =========================================================================== */
function CompareModal({
  isOpen,
  onClose,
  activePlans,
  planDisplayPrice,
  onSelectPlan,
}: {
  isOpen: boolean;
  onClose: () => void;
  activePlans: PlanData[];
  planDisplayPrice: (p: PlanData) => number;
  onSelectPlan: (id: string) => void;
}) {
  const [differencesOnly, setDifferencesOnly] = useState(false);
  const paidPlans = activePlans.filter((p) => p.id !== "free");

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="animate-in fade-in fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 px-3 py-5 backdrop-blur-sm duration-150 sm:p-6 md:p-10"
      onClick={onClose}
    >
      <div
        className="bg-card border-border animate-in zoom-in-95 flex h-auto max-h-[86vh] w-full max-w-[960px] flex-col overflow-hidden rounded-[20px] border shadow-2xl duration-200 sm:max-h-[calc(100vh-48px)] sm:rounded-[28px] md:max-h-[calc(100vh-80px)]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cmp-title"
      >
        {/* Header */}
        <div className="border-border from-muted/30 flex shrink-0 items-start justify-between gap-3 border-b bg-gradient-to-b to-transparent px-4 py-3.5 sm:items-center sm:px-6 sm:py-5">
          <div>
            <h2
              id="cmp-title"
              className="text-foreground m-0 text-[16px] leading-tight font-bold sm:text-[20px]"
            >
              Compare Rahvana plans
            </h2>
            <p className="text-muted-foreground m-0 mt-0.5 text-[11.5px] sm:text-[13px]">
              See exactly what&apos;s included in Basic, Premium, and Executive.
            </p>
          </div>
          <button
            onClick={onClose}
            className="border-border bg-card hover:bg-muted/60 mt-0.5 shrink-0 cursor-pointer rounded-full border p-1.5 transition-colors sm:mt-0 sm:p-[7px]"
            aria-label="Close"
          >
            <IconX className="h-4 w-4 sm:h-[15px] sm:w-[15px]" />
          </button>
        </div>

        {/* Scrollable area — unified container for headers, table rows, and CTAs */}
        <div className="scrollbar-premium bg-card flex-1 overflow-x-hidden overflow-y-auto">
          <div className="flex min-h-full w-full flex-col">
            {/* Sticky plan headers bar */}
            <div className="bg-card/95 border-border sticky top-0 z-20 shrink-0 border-b px-3 py-2.5 shadow-xs backdrop-blur-md sm:px-6 sm:py-3">
              {/* Mobile controls bar (Differences switch) */}
              <div className="border-border/40 mb-2 flex items-center justify-between gap-2 border-b pb-2 sm:hidden">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={differencesOnly}
                    onClick={() => setDifferencesOnly(!differencesOnly)}
                    className={`ring-offset-background relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none ${
                      differencesOnly ? "bg-primary" : "bg-muted"
                    }`}
                  >
                    <span className="sr-only">Differences only</span>
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-surface-raised shadow-sm ring-0 transition duration-200 ${
                        differencesOnly ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </button>
                  <span className="text-muted-foreground text-[11.5px] leading-tight font-medium select-none">
                    Show differences only
                  </span>
                </div>
              </div>

              {/* Plan headers grid */}
              <div className="grid grid-cols-3 items-center gap-1.5 sm:grid-cols-[minmax(140px,180px)_repeat(3,minmax(0,1fr))] sm:gap-3">
                {/* Desktop switch column */}
                <div className="hidden items-center gap-2 sm:flex sm:gap-3">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={differencesOnly}
                    onClick={() => setDifferencesOnly(!differencesOnly)}
                    className={`ring-offset-background focus-visible:ring-ring relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none ${
                      differencesOnly ? "bg-primary" : "bg-muted"
                    }`}
                  >
                    <span className="sr-only">Differences only</span>
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-surface-raised shadow-sm ring-0 transition duration-200 ${
                        differencesOnly ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </button>
                  <span className="text-muted-foreground text-[11px] leading-tight font-medium select-none sm:text-[12px]">
                    Differences
                    <br />
                    only
                  </span>
                </div>

                {paidPlans.map((plan) => {
                  const tc = TIER[plan.id as TierKey];
                  return (
                    <div
                      key={plan.id}
                      className={`rounded-[12px] border px-1.5 py-1.5 text-center sm:rounded-[16px] sm:px-3 sm:py-2.5 ${tc.border} ${tc.cardBg} ${tc.glow} shadow-sm`}
                    >
                      <div
                        className={`mb-0.5 text-[9px] font-extrabold tracking-wider uppercase sm:text-[10px] sm:tracking-widest ${tc.textAccent}`}
                      >
                        {plan.name}
                      </div>
                      <div className="text-[12px] leading-tight font-bold sm:text-[15px]">
                        ${planDisplayPrice(plan)}
                        <span className="text-muted-foreground ml-0.5 text-[9.5px] font-normal sm:text-[11px]">
                          /mo
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Comparison table groups */}
            <div className="flex-1 pb-2">
              {COMPARISON_GROUPS.map((group, gi) => {
                const rows = differencesOnly
                  ? group.rows.filter((r) => new Set(r.slice(1)).size > 1)
                  : group.rows;
                if (!rows.length) return null;
                return (
                  <div key={gi} className="border-border/50 border-b last:border-0">
                    <div className="bg-muted/30 border-border/30 border-y px-3 py-1.5 sm:px-6 sm:py-2">
                      <span className="text-primary text-[9.5px] font-extrabold tracking-[0.12em] uppercase sm:text-[10.5px]">
                        {group.label}
                      </span>
                    </div>
                    {rows.map((row, ri) => (
                      <div
                        key={ri}
                        className={`border-border/20 border-t ${
                          ri % 2 === 0 ? "bg-card" : "bg-muted/[0.04]"
                        }`}
                      >
                        {/* Mobile view (< sm): label on top, 3 plan values below in 3 columns */}
                        <div className="block px-3 py-2 sm:hidden">
                          <div className="text-foreground mb-1.5 text-[11.5px] leading-snug font-medium">
                            {row[0]}
                          </div>
                          <div className="grid grid-cols-3 items-center gap-1.5">
                            {row.slice(1).map((val, vi) => (
                              <div key={vi} className="flex justify-center text-center">
                                <ComparisonCell value={val} planId={paidPlans[vi]?.id} />
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Desktop view (>= sm): 4-column layout side-by-side */}
                        <div className="hidden grid-cols-[minmax(140px,180px)_repeat(3,minmax(0,1fr))] items-center gap-3 px-6 py-[11px] sm:grid">
                          <span className="text-foreground text-[13px] leading-snug font-medium">
                            {row[0]}
                          </span>
                          {row.slice(1).map((val, vi) => (
                            <div key={vi} className="flex justify-center text-center">
                              <ComparisonCell value={val} planId={paidPlans[vi]?.id} />
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Fixed CTA Footer */}
        <div className="border-border bg-card/95 shrink-0 rounded-b-[20px] border-t px-3 py-3.5 backdrop-blur-md sm:rounded-b-[28px] sm:px-8 sm:py-5">
          <p className="text-muted-foreground mb-2.5 text-center text-[10px] font-extrabold tracking-[0.12em] uppercase sm:mb-4 sm:text-[11.5px]">
            Select a plan to get started
          </p>
          <div className="mx-auto grid max-w-[720px] grid-cols-3 gap-1.5 sm:gap-4">
            {paidPlans.map((plan) => {
              const tc = TIER[plan.id as TierKey];
              return (
                <button
                  key={plan.id}
                  className={`group inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-full px-1.5 py-2 text-center text-[11px] leading-none font-bold shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 min-[380px]:text-[12.5px] sm:gap-2 sm:px-4 sm:py-3 sm:text-[14px] ${tc.btn}`}
                  onClick={() => {
                    onSelectPlan(plan.id);
                    onClose();
                  }}
                >
                  <span>
                    <span className="hidden sm:inline">Choose </span>
                    {plan.name}
                  </span>
                  <span className="shrink-0 text-[12px] leading-none transition-transform duration-150 group-hover:translate-x-0.5 sm:text-[15px]">
                    →
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ===========================================================================
   BENEFICIARY UPGRADE MODAL & GRADIENTS
   =========================================================================== */
const BENEFICIARY_COLOR_GRADIENTS = [
  "from-teal-600 to-emerald-700",
  "from-sky-600 to-blue-700",
  "from-purple-600 to-indigo-700",
  "from-amber-600 to-orange-700",
  "from-rose-600 to-pink-700",
  "from-emerald-600 to-teal-800",
];

function BeneficiaryUpgradeSelectModal({
  isOpen,
  onClose,
  candidates,
  selectedCandidateId,
  onSelectCandidate,
  getCandidateEffectiveTier,
  getCandidateDisplayName,
}: {
  isOpen: boolean;
  onClose: () => void;
  candidates: any[];
  selectedCandidateId: string | null;
  onSelectCandidate: (id: string) => void;
  getCandidateEffectiveTier: (cand: any) => string;
  getCandidateDisplayName: (cand: any) => string;
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="animate-in fade-in fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 px-4 py-6 backdrop-blur-sm duration-150"
      onClick={onClose}
    >
      <div
        className="bg-card border-border animate-in zoom-in-95 flex w-full max-w-[480px] flex-col overflow-hidden rounded-[24px] border shadow-2xl duration-200"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="beneficiary-select-title"
      >
        {/* Header */}
        <div className="border-border from-muted/30 flex shrink-0 items-center justify-between border-b bg-gradient-to-b to-transparent px-5 py-4 sm:px-6 sm:py-5">
          <div className="flex items-center gap-2.5">
            <span className="bg-primary/10 text-primary flex h-8 w-8 items-center justify-center rounded-full">
              <Users className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2
                id="beneficiary-select-title"
                className="text-foreground m-0 text-[16px] leading-tight font-bold sm:text-[18px]"
              >
                Select Beneficiary to Upgrade
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="border-border bg-card hover:bg-muted/60 shrink-0 cursor-pointer rounded-full border p-1.5 transition-colors"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Candidates List */}
        <div className="scrollbar-premium max-h-[60vh] overflow-y-auto p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-7">
            {candidates.map((cand, index) => {
              const candTier = getCandidateEffectiveTier(cand);
              const isSelected = selectedCandidateId === cand.id;
              const displayName = getCandidateDisplayName(cand);
              const initial = (
                cand.relation && cand.relation !== "Other"
                  ? cand.relation[0]
                  : cand.fullName?.trim()
                    ? cand.fullName.trim()[0]
                    : cand.label?.[0] || "B"
              ).toUpperCase();
              const gradient =
                BENEFICIARY_COLOR_GRADIENTS[index % BENEFICIARY_COLOR_GRADIENTS.length];

              return (
                <button
                  key={cand.id}
                  type="button"
                  onClick={() => {
                    onSelectCandidate(cand.id);
                    onClose();
                  }}
                  className="group relative flex cursor-pointer flex-col items-center text-center transition-all focus:outline-none"
                >
                  {/* Profile Avatar */}
                  <div className="relative">
                    <div
                      className={`flex h-16 w-16 items-center justify-center rounded-full text-xl font-bold transition-all duration-200 sm:h-20 sm:w-20 sm:text-2xl ${
                        isSelected
                          ? `bg-gradient-to-br ${gradient} ring-offset-card ring-primary scale-105 text-white opacity-100 shadow-lg ring-4 ring-offset-2`
                          : `bg-gradient-to-br ${gradient} text-white opacity-75 shadow-xs group-hover:scale-105 group-hover:opacity-100 group-hover:shadow-md`
                      }`}
                    >
                      {cand.avatarUrl ? (
                        <img
                          src={cand.avatarUrl}
                          alt={displayName}
                          className="h-full w-full rounded-full object-cover"
                        />
                      ) : (
                        <span>{initial}</span>
                      )}
                    </div>

                    {/* Plan Badge (Icon only, top right of profile circle) */}
                    <div className="absolute -top-1.5 -right-1.5 z-10">
                      <JourneyPlanBadge
                        tier={candTier}
                        iconOnly={true}
                        className="border-background h-6 w-6 border-2 shadow-xs sm:h-7 sm:w-7"
                      />
                    </div>

                    {/* Floating Selected Checkmark Badge */}
                    {isSelected && (
                      <div className="ring-card animate-in zoom-in-75 bg-primary absolute -right-1 -bottom-1 z-10 flex h-5 w-5 items-center justify-center rounded-full text-white shadow-xs ring-2 duration-150 sm:h-6 sm:w-6">
                        <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      </div>
                    )}
                  </div>

                  {/* Name below Avatar */}
                  <div className="mt-2.5 flex max-w-[130px] flex-col items-center">
                    <span
                      className={`line-clamp-1 text-[13.5px] leading-tight font-bold transition-colors ${
                        isSelected
                          ? "text-primary dark:text-teal-400"
                          : "text-foreground group-hover:text-primary"
                      }`}
                      title={displayName}
                    >
                      {displayName}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        {/* <div className="border-border bg-muted/20 text-muted-foreground flex items-center justify-between border-t px-6 py-3.5 text-xs">
          <span>Click any beneficiary to switch</span>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground font-semibold hover:underline"
          >
            Cancel
          </button>
        </div> */}
      </div>
    </div>
  );
}

/* ===========================================================================
   MAIN PRICING CONTENT
   =========================================================================== */
function PricingContent() {
  const searchParams = useSearchParams();

  const [userId, setUserId] = useState<string | null>(null);
  const [journeyTiers, setJourneyTiers] = useState<Record<string, string>>({});
  const [journeyStartDates, setJourneyStartDates] = useState<Record<string, string>>({});
  const [userJourneys, setUserJourneys] = useState<any[]>([]);
  const [accountPlanPurchaseDate, setAccountPlanPurchaseDate] = useState<string | null>(null);
  const [isLoadingUser, setIsLoadingUser] = useState(true);
  const [isProcessingAutoCheckout, setIsProcessingAutoCheckout] = useState(false);
  const [isManualCheckoutLoading, setIsManualCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const [mode, setMode] = useState<"plans" | ResourceMode>("plans");
  const [purchaseStep, setPurchaseStep] = useState<"browse" | "review">("browse");
  const [summaryInfoOpen, setSummaryInfoOpen] = useState(false);

  const [visa, setVisa] = useState<string>(() => {
    if (typeof window === "undefined") {
      return "";
    }

    return localStorage.getItem("rahvana_selected_visa") ?? "";
  });
  // Step control — when a visa was already picked (or restored from storage)
  // the user lands on plan selection; flipping this back to true returns them
  // to journey selection without losing their current pick (it stays visibly
  // highlighted on the journey cards).
  const [isChangingJourney, setIsChangingJourney] = useState(false);
  // Journey opened only to look at its plans: the user already holds its highest
  // plan, so nothing on the plan screen can be bought.
  const [viewOnlyVisa, setViewOnlyVisa] = useState<string | null>(null);
  const isViewOnly = viewOnlyVisa !== null && viewOnlyVisa === visa;
  const billing = "monthly";

  const [selectedPlan, setSelectedPlan] = useState("premium");

  const { showToast } = useToast();
  const { candidates, activeCandidate } = useCandidate();
  const { openTopup } = useWallet();

  // Multi-candidate sponsorship state (IR-5 parents, IR-2/CR-2 children, etc.)
  const [candidateCount, setCandidateCount] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const pParam = urlParams.get("candidate_count") || urlParams.get("parents");
      if (pParam) {
        const parsed = parseInt(pParam, 10);
        if (!isNaN(parsed) && parsed >= 1) return parsed;
      }
    }
    return 1;
  });
  // Compatibility aliases for parent-specific references
  // const parentCount = candidateCount;
  // const setParentCount = setCandidateCount;

  const [isEligibilityConfirmed, setIsEligibilityConfirmed] = useState<boolean>(true);

  const [comparePlansOpen, setComparePlansOpen] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number>(-1);
  const [checkoutCanceled, setCheckoutCanceled] = useState(false);

  // Derived category & candidate roster
  const isMultiCandidate = isMultiCandidateCategory(visa);
  const isIr5 = Boolean(
    visa && (visa.toUpperCase().includes("IR-5") || visa.toUpperCase().includes("IR5"))
  );
  const canonicalVisa = useMemo(() => getBaseVisaCategory(visa), [visa]);
  // Base journey key of the selected category ("ir5" / "ir2" / "ir1"); an unknown or
  // empty category keeps the historical IR-1 default.
  const selectedBaseKey = useMemo(() => {
    const key = journeyKeyForSlot(isIr5 ? "IR-5" : canonicalVisa, 1);
    return key && key !== "unknown" ? key : "ir1";
  }, [isIr5, canonicalVisa]);

  // Beneficiary wording per multi-candidate category (Parents / Children / Siblings),
  // from lib/pricing/journeyCategories.ts.
  const candidateTerm = useMemo(() => getCandidateTerminology(visa), [visa]);
  const isPricePending = isJourneyPricePending(visa);

  const categoryCandidates = useMemo(() => {
    if (!isMultiCandidate && !isIr5) return [];

    // Candidates of THIS category's pool (IR-2 and CR-2 children together), each joined
    // to its own journey row by its category slot. An IR-2 child is never mistaken for an
    // IR-5 parent, whatever its account-wide id.
    const roster = candidates || [];
    const members = poolMembers(roster, canonicalVisa);
    const poolBase = parseJourneyKey(journeyKeyForSlot(canonicalVisa, 1)).base;
    const poolRows = (userJourneys || []).filter(
      (j) => parseJourneyKey(String(j.journey_type || "")).base === poolBase
    );

    const rowFor = (key: string) => {
      const rows = poolRows.filter(
        (j) => canonicalJourneyKey(String(j.journey_type || "")) === key
      );
      return rows.find((j) => (j.subscription_tier || "free") !== "free") || rows[0];
    };

    const merged = members.map((c) => {
      const row = rowFor(getJourneyKeyForCandidate(c));
      const rowTier = row?.subscription_tier || "free";
      return {
        ...c,
        tier: rowTier !== "free" ? rowTier : c.tier || "free",
        createdAt: c.createdAt || row?.created_at,
      };
    });

    // Legacy rosters may miss a candidate whose journey exists (bought before the roster
    // was saved). Show it under the id its key implied before category slots existed,
    // but only when no roster candidate already uses that id.
    const ownedKeys = new Set(merged.map((c) => getJourneyKeyForCandidate(c)));
    for (const j of poolRows) {
      const key = canonicalJourneyKey(String(j.journey_type || ""));
      if (!key || ownedKeys.has(key)) continue;
      const slot = parseJourneyKey(key).slot;
      const legacyId = `candidate-${slot}`;
      if (roster.some((c) => c.id === legacyId)) continue;
      ownedKeys.add(key);
      merged.push({
        id: legacyId,
        label: `Candidate ${slot}`,
        relation: primaryCandidateDefaults(journeyBaseCategory(canonicalVisa)).relation,
        fullName: "",
        visaCategory: canonicalVisa,
        tier: j.subscription_tier || "free",
        isPrimary: slot === 1,
        isPreview: false,
        colorTag: slot === 1 ? "purple" : "teal",
        createdAt: j.created_at,
      });
    }

    return merged.sort(
      (a, b) =>
        getCandidateSlot(a) - getCandidateSlot(b) ||
        (candidateIdNumber(a.id) ?? 0) - (candidateIdNumber(b.id) ?? 0)
    );
  }, [candidates, userJourneys, isMultiCandidate, isIr5, canonicalVisa]);

  const getCandidateDisplayName = useCallback(
    (c: { fullName?: string; label?: string; relation?: string }) => {
      if (c.fullName && c.fullName.trim()) {
        const trimmed = c.fullName.trim();
        return c.relation &&
          c.relation !== "Other" &&
          c.relation.toLowerCase() !== trimmed.toLowerCase()
          ? `${trimmed} (${c.relation})`
          : trimmed;
      }
      if (c.relation && c.relation !== "Other") {
        return c.label && c.label !== c.relation ? `${c.relation} (${c.label})` : c.relation;
      }
      return c.label || "Beneficiary";
    },
    []
  );

  const getCandidateEffectiveTier = useCallback(
    (c: {
      id: string;
      tier?: string;
      isPrimary?: boolean;
      visaCategory?: string;
      categorySlot?: number;
    }) => {
      if (c.tier && c.tier !== "free") return c.tier.toLowerCase();
      const jKey = getJourneyKeyForCandidate({
        ...c,
        visaCategory: c.visaCategory || canonicalVisa,
      }).toLowerCase();
      const cleanKey = jKey.replace(/[-_]/g, "");
      const altKey = jKey.includes("-") ? jKey.replace(/-/g, "_") : jKey.replace(/_/g, "-");

      const foundTier = journeyTiers[jKey] || journeyTiers[cleanKey] || journeyTiers[altKey];
      if (foundTier && foundTier !== "free") return foundTier.toLowerCase();

      const baseKey = journeyKeyForSlot(canonicalVisa, 1);
      if (isCategoryPrimary(c) && journeyTiers[baseKey] && journeyTiers[baseKey] !== "free")
        return journeyTiers[baseKey].toLowerCase();
      return "free";
    },
    [canonicalVisa, journeyTiers]
  );

  // Candidates in this category with an existing PAID plan (eligible for upgrade)
  const upgradableCategoryCandidates = useMemo(() => {
    return categoryCandidates.filter((c) => {
      const t = getCandidateEffectiveTier(c);
      return t !== "free";
    });
  }, [categoryCandidates, getCandidateEffectiveTier]);

  const beneficiaryUpgradeOptions: DropdownOption[] = useMemo(() => {
    return upgradableCategoryCandidates.map((cand) => {
      const tier = getCandidateEffectiveTier(cand);
      const isExecutive = tier === "executive";
      const name = getCandidateDisplayName(cand);
      const initial = (
        cand.relation && cand.relation !== "Other"
          ? cand.relation[0]
          : cand.fullName?.trim()
            ? cand.fullName.trim()[0]
            : cand.label?.[0] || "B"
      ).toUpperCase();

      const avatarBg =
        cand.colorTag &&
        {
          teal: "from-teal-600 to-emerald-700 text-white",
          purple: "from-purple-600 to-indigo-700 text-white",
          blue: "from-blue-600 to-cyan-700 text-white",
          amber: "from-amber-500 to-orange-600 text-white",
          rose: "from-rose-500 to-pink-600 text-white",
          emerald: "from-emerald-600 to-teal-700 text-white",
        }[cand.colorTag]
          ? {
              teal: "from-teal-600 to-emerald-700 text-white",
              purple: "from-purple-600 to-indigo-700 text-white",
              blue: "from-blue-600 to-cyan-700 text-white",
              amber: "from-amber-500 to-orange-600 text-white",
              rose: "from-rose-500 to-pink-600 text-white",
              emerald: "from-emerald-600 to-teal-700 text-white",
            }[cand.colorTag]
          : "from-primary to-[#14919b] text-white";

      const avatar = (
        <span
          className={`flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full bg-linear-to-br ${avatarBg} text-[10px] font-bold shadow-xs ${
            isExecutive ? "opacity-60 saturate-50" : ""
          }`}
        >
          {cand.avatarUrl ? (
            <img
              src={cand.avatarUrl}
              alt={name}
              className="h-full w-full rounded-full object-cover"
            />
          ) : (
            <span>{initial}</span>
          )}
        </span>
      );

      const rightBadge =
        tier && tier !== "free" ? (
          <div className="flex shrink-0 items-center gap-1.5">
            {isExecutive && (
              <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
                Max Plan
              </span>
            )}
            <JourneyPlanBadge
              tier={tier}
              iconOnly={true}
              className="!h-5 !w-5 shrink-0 [&>img]:!h-3 [&>img]:!w-3"
            />
          </div>
        ) : null;

      const disabledReason = isExecutive
        ? `${name} is currently on the Executive plan (highest plan) and cannot be upgraded.`
        : undefined;

      return {
        value: cand.id,
        label: name,
        icon: avatar,
        rightElement: rightBadge,
        disabled: isExecutive,
        disabledReason,
        // subLabel: isExecutive ? "Executive plan (highest tier) · Cannot be upgraded" : undefined,
      };
    });
  }, [upgradableCategoryCandidates, getCandidateEffectiveTier, getCandidateDisplayName]);

  const [selectedUpgradeCandidateId, setSelectedUpgradeCandidateId] = useState<string | null>(null);

  // Active upgrade candidate selection — ONLY picks among candidates with paid plans that can be upgraded
  const activeUpgradeCandidate = useMemo(() => {
    if (upgradableCategoryCandidates.length === 0) return null;
    if (selectedUpgradeCandidateId) {
      const found = upgradableCategoryCandidates.find((c) => c.id === selectedUpgradeCandidateId);
      if (found && getCandidateEffectiveTier(found) !== "executive") return found;
    }
    // Prefer first upgradable candidate (not executive)
    const upgradable = upgradableCategoryCandidates.find((c) => {
      const t = getCandidateEffectiveTier(c);
      return t !== "executive";
    });
    if (upgradable) return upgradable;
    // Fall back to active candidate from context if in upgradable list and not executive
    const activeFromCtx = upgradableCategoryCandidates.find((c) => c.id === activeCandidate?.id);
    if (activeFromCtx && getCandidateEffectiveTier(activeFromCtx) !== "executive")
      return activeFromCtx;
    return upgradableCategoryCandidates[0];
  }, [
    upgradableCategoryCandidates,
    selectedUpgradeCandidateId,
    getCandidateEffectiveTier,
    activeCandidate?.id,
  ]);

  useEffect(() => {
    if (activeUpgradeCandidate && activeUpgradeCandidate.id !== selectedUpgradeCandidateId) {
      setSelectedUpgradeCandidateId(activeUpgradeCandidate.id);
    }
  }, [activeUpgradeCandidate, selectedUpgradeCandidateId]);

  const isAddingCandidate = searchParams.get("action") === "add_candidate";
  const hasActiveMultiCandidate = Boolean(
    (journeyTiers[selectedBaseKey] && journeyTiers[selectedBaseKey] !== "free") ||
    upgradableCategoryCandidates.length > 0
  );
  const isMultiCandidateExecutive = Boolean(
    upgradableCategoryCandidates.length > 0
      ? upgradableCategoryCandidates.every((c) => getCandidateEffectiveTier(c) === "executive")
      : journeyTiers[selectedBaseKey]?.toLowerCase() === "executive"
  );
  const canUpgradeMultiCandidate = Boolean(
    hasActiveMultiCandidate &&
    (upgradableCategoryCandidates.length > 0
      ? upgradableCategoryCandidates.some((c) => {
          const t = getCandidateEffectiveTier(c);
          return t !== "executive";
        })
      : !isMultiCandidateExecutive)
  );

  const [multiCandidateAction, setMultiCandidateAction] = useState<"upgrade" | "add_candidate">(
    () => {
      if (typeof window !== "undefined") {
        const actionParam = new URLSearchParams(window.location.search).get("action");
        if (actionParam === "add_candidate") return "add_candidate";
        if (actionParam === "upgrade") return "upgrade";
      }
      return "upgrade";
    }
  );

  // Everyone already on Executive: nothing to upgrade, so the only purchase left is
  // adding another person. Without this the page stayed on "upgrade" with the switch
  // hidden and checkout went out untagged (neither upgrade nor add_candidate).
  useEffect(() => {
    if (hasActiveMultiCandidate && !canUpgradeMultiCandidate && multiCandidateAction !== "add_candidate") {
      setMultiCandidateAction("add_candidate");
    }
  }, [hasActiveMultiCandidate, canUpgradeMultiCandidate, multiCandidateAction]);

  const isUpgradingCandidate = Boolean(
    (isMultiCandidate || isIr5) && canUpgradeMultiCandidate && multiCandidateAction === "upgrade"
  );
  const isAddingAnotherCandidate = Boolean(
    (isMultiCandidate || isIr5) &&
    (isAddingCandidate || (hasActiveMultiCandidate && multiCandidateAction === "add_candidate"))
  );
  const existingPurchasedCandidates = useMemo(() => {
    if (!isIr5 && !isMultiCandidate) return 0;
    if (upgradableCategoryCandidates.length > 0) return upgradableCategoryCandidates.length;
    if (hasActiveMultiCandidate) return 1;
    return 0;
  }, [isIr5, isMultiCandidate, upgradableCategoryCandidates.length, hasActiveMultiCandidate]);

  const totalEffectiveCandidates = useMemo(() => {
    return isAddingAnotherCandidate ? existingPurchasedCandidates + candidateCount : candidateCount;
  }, [isAddingAnotherCandidate, existingPurchasedCandidates, candidateCount]);

  const candidateMultiplier =
    (isMultiCandidate || isIr5) && !isUpgradingCandidate ? candidateCount : 1;
  // const parentMultiplier = candidateMultiplier;

  // IR-5 statutory eligibility aliases
  const isAddingAnotherParent = isAddingAnotherCandidate;
  const totalEffectiveParents = totalEffectiveCandidates;

  const isIr1Purchased = Boolean(journeyTiers.ir1 && journeyTiers.ir1 !== "free");
  const isIr1Executive = journeyTiers.ir1?.toLowerCase() === "executive";
  const canUpgradeIr1 = Boolean(isIr1Purchased && !isIr1Executive);

  // Auto-switch away from IR-1 ONLY if user already has executive plan (cannot upgrade),
  // unless they chose to view its plans.
  useEffect(() => {
    if (isIr1Executive && !isViewOnly && (visa.includes("IR-1") || visa.includes("CR-1"))) {
      setVisa("IR-5");
    }
  }, [isIr1Executive, isViewOnly, visa]);

  // Reset eligibility confirmation when switching back to <= 2 total parents (IR-5 only)
  useEffect(() => {
    if (!isIr5 || totalEffectiveCandidates <= 2) {
      setIsEligibilityConfirmed(true);
    } else {
      setIsEligibilityConfirmed(false);
    }
  }, [isIr5, totalEffectiveCandidates]);

  const activeVisaCategory = useMemo(
    () => VISA_CATEGORIES.find((v) => v.id === visa) || VISA_CATEGORIES[0],
    [visa]
  );
  const activeExplorerCard = useMemo(
    () =>
      EXPLORER_CARDS.find(
        (c) => c.code === visa || c.slug === visa.toLowerCase() || visa.includes(c.code)
      ),
    [visa]
  );
  const selectedJourneyTier = useMemo(() => {
    if (isUpgradingCandidate && activeUpgradeCandidate) {
      return getCandidateEffectiveTier(activeUpgradeCandidate);
    }
    // The selected category's base journey (IR-2 no longer falls back to IR-1's tier).
    return journeyTiers[selectedBaseKey] ?? "free";
  }, [
    isUpgradingCandidate,
    activeUpgradeCandidate,
    getCandidateEffectiveTier,
    selectedBaseKey,
    journeyTiers,
  ]);

  // When viewing single-candidate journey or upgrading IR-5 / IR-2, ensure selectedPlan defaults to a valid upgrade tier
  const isUpgradingThisJourney = useMemo(
    () => (!isMultiCandidate && canUpgradeIr1) || isUpgradingCandidate,
    [isMultiCandidate, canUpgradeIr1, isUpgradingCandidate]
  );

  // When viewing single-candidate journey or upgrading IR-5, ensure selectedPlan defaults to a valid upgrade tier
  useEffect(() => {
    if (isUpgradingThisJourney && selectedJourneyTier && selectedJourneyTier !== "free") {
      const TIER_RANK: Record<string, number> = { free: 0, basic: 1, premium: 2, executive: 3 };
      const currentRank = TIER_RANK[selectedJourneyTier] || 0;
      setSelectedPlan((prev) => {
        const prevRank = TIER_RANK[prev] || 0;
        if (prevRank <= currentRank) {
          return currentRank === 1 ? "premium" : "executive";
        }
        return prev;
      });
    }
  }, [selectedJourneyTier, isUpgradingThisJourney]);

  const activePlans = activeVisaCategory.plans;
  const paidPlans = activePlans.filter((p) => p.id !== "free");
  const currentPlanData = activePlans.find((p) => p.id === selectedPlan) || activePlans[2];

  const activeSubscriptionStartDate = useMemo(() => {
    if (isUpgradingCandidate && activeUpgradeCandidate) {
      if (activeUpgradeCandidate.createdAt) {
        return activeUpgradeCandidate.createdAt;
      }
      const candKey = getJourneyKeyForCandidate({
        ...activeUpgradeCandidate,
        visaCategory: activeUpgradeCandidate.visaCategory || canonicalVisa,
      }).toLowerCase();
      const cleanKey = candKey.replace(/[-_]/g, "");
      if (journeyStartDates[candKey]) return journeyStartDates[candKey];
      if (journeyStartDates[cleanKey]) return journeyStartDates[cleanKey];
    }
    const catKey = selectedBaseKey;
    return journeyStartDates[catKey] || accountPlanPurchaseDate || null;
  }, [
    isUpgradingCandidate,
    activeUpgradeCandidate,
    canonicalVisa,
    selectedBaseKey,
    journeyStartDates,
    accountPlanPurchaseDate,
  ]);

  const subscriptionCycle = useMemo(() => {
    return calculateSubscriptionCycle(activeSubscriptionStartDate);
  }, [activeSubscriptionStartDate]);

  // Dynamic 12-month upgrade schedule calculator
  // Total commitment = Remaining current plan amount + (Target plan - Current plan difference)
  // New Monthly Rate = Total commitment / 12
  const getPlanUpgradeDiff = useCallback(
    (targetPlan: PlanData) => {
      if (!isUpgradingThisJourney || !selectedJourneyTier || selectedJourneyTier === "free") {
        return null;
      }

      const curPlan = activePlans.find((p) => p.id === selectedJourneyTier);
      if (!curPlan) return null;

      const schedule = calculateUpgradeSchedule({
        currentPlan: curPlan,
        targetPlan,
        monthsElapsed: subscriptionCycle.monthsElapsed,
        monthsRemaining: subscriptionCycle.monthsRemaining,
      });

      if (!schedule) return null;

      return {
        ...schedule,
        // Backward compatibility properties for existing card renderers:
        diffAnnual: schedule.totalNewCommitment,
        diffMonthly: schedule.newMonthlyRate,
        curAnnual: schedule.currentPlanAnnual,
        targetAnnual: schedule.targetPlanAnnual,
      };
    },
    [isUpgradingThisJourney, selectedJourneyTier, activePlans, subscriptionCycle]
  );

  const currentPlanUpgradeDiff = useMemo(
    () => getPlanUpgradeDiff(currentPlanData),
    [getPlanUpgradeDiff, currentPlanData]
  );

  const planDisplayPrice = (plan: PlanData) => {
    const diff = getPlanUpgradeDiff(plan);
    if (diff) {
      return diff.diffMonthly;
    }
    return plan.monthlyPrice * candidateMultiplier;
  };

  const summaryBase =
    mode === "plans" && currentPlanData.id !== "free"
      ? currentPlanUpgradeDiff
        ? currentPlanUpgradeDiff.diffAnnual
        : currentPlanData.annualPrice * candidateMultiplier
      : 0;
  const summaryTotal = summaryBase;

  const resourcesForMode = useMemo(() => {
    if (mode === "plans") return [];
    return ADDONS.filter((a) => a.kind === mode).sort((a, b) => a.title.localeCompare(b.title));
  }, [mode]);

  useEffect(() => {
    if (visa) {
      localStorage.setItem("rahvana_selected_visa", visa);
    } else {
      localStorage.removeItem("rahvana_selected_visa");
    }
  }, [visa]);

  // Handlers
  const handleCheckout = useCallback(
    async (uid: string, planOverride?: string) => {
      if (isProcessingAutoCheckout) return;
      setIsProcessingAutoCheckout(true);
      setCheckoutError(null);
      try {
        const res = await fetch("/api/stripe/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productTier: planOverride || (mode === "plans" ? selectedPlan : undefined),
            visaCategory: visa,
            billing,
            userId: uid,
            candidateCount: isMultiCandidate ? (isUpgradingCandidate ? 1 : candidateCount) : 1,
            candidateId:
              isUpgradingCandidate && activeUpgradeCandidate
                ? activeUpgradeCandidate.id
                : undefined,
            action: isUpgradingThisJourney
              ? "upgrade"
              : isAddingCandidate ||
                  (hasActiveMultiCandidate && multiCandidateAction === "add_candidate")
                ? "add_candidate"
                : undefined,
            upgradeTotal: currentPlanUpgradeDiff
              ? currentPlanUpgradeDiff.totalNewCommitment
              : undefined,
            newMonthlyPrice: currentPlanUpgradeDiff
              ? currentPlanUpgradeDiff.newMonthlyRate
              : undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          // Past-due / payment-recovery case: the server tells us to send the user
          // to the billing portal to fix their existing plan instead of buying a
          // duplicate. Route there rather than showing a dead-end error.
          if (data?.portal) {
            try {
              const portalRes = await fetch("/api/stripe/portal", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ userId: uid }),
              });
              const portalData = await portalRes.json();
              if (portalData?.url) {
                window.location.href = portalData.url;
                return;
              }
            } catch (portalErr) {
              console.error("Portal redirect failed:", portalErr);
            }
          }
          // Prefer the server's specific message (e.g. "you already own", past-due
          // recovery) over the generic fallback.
          setCheckoutError(data?.error || `${msg(E.DASH_CHECKOUT_NO_URL)}`);
          setIsProcessingAutoCheckout(false);
          return;
        }
        if (data.url) window.location.href = data.url;
      } catch (err) {
        console.error("Checkout error:", err);
        setCheckoutError(`${msg(E.DASH_CHECKOUT_NO_URL)}`);
        setIsProcessingAutoCheckout(false);
      }
    },
    [
      selectedPlan,
      visa,
      billing,
      isIr5,
      isMultiCandidate,
      candidateCount,
      isProcessingAutoCheckout,
      isAddingCandidate,
      hasActiveMultiCandidate,
      activeUpgradeCandidate,
      currentPlanUpgradeDiff,
      isUpgradingCandidate,
      isUpgradingThisJourney,
      mode,
      multiCandidateAction,
    ]
  );

  // Apply deep-link params (mode / plan / visa) into state. Old `addons=` links
  // only pick the tab; add-ons are no longer sold here. This must
  // run ONLY when the URL actually changes — never when other state (e.g. the
  // recreated handleCheckout callback) changes, otherwise every user edit to the
  // selection would be instantly reverted back to the URL value. We key the
  // effect off the stringified params so it is stable across unrelated renders.
  const searchParamsString = searchParams.toString();
  useEffect(() => {
    const plan = searchParams.get("plan");
    const addons = searchParams.get("addons");
    const visaCat = searchParams.get("visa");
    const modeParam = searchParams.get("mode");
    if (
      (modeParam === "plans" ||
        modeParam === "tools" ||
        modeParam === "services" ||
        modeParam === "guides") &&
      (SHOW_INDIVIDUAL_RESOURCE_TABS || modeParam === "plans")
    ) {
      setMode(modeParam);
    } else if (modeParam === "resources" && SHOW_INDIVIDUAL_RESOURCE_TABS) {
      // Legacy alias — route to the tab that owns the first deep-linked add-on.
      const firstAddon = addons?.split(",").filter(Boolean)[0];
      const found = firstAddon ? ADDONS.find((a) => a.id === firstAddon) : undefined;
      setMode((found?.kind as ResourceMode) ?? "tools");
    }
    if (plan) setSelectedPlan(plan);
    if (visaCat && AVAILABLE_VISA_IDS.includes(visaCat)) setVisa(visaCat);
    const parentsParam = searchParams.get("parents") || searchParams.get("candidate_count");
    if (parentsParam) {
      const parsed = parseInt(parentsParam, 10);
      if (!isNaN(parsed) && parsed >= 1) setCandidateCount(parsed);
    }
    if (searchParams.get("action") === "add_candidate") {
      setMultiCandidateAction("add_candidate");
      setCandidateCount(1);
    } else if (searchParams.get("action") === "upgrade") {
      setMultiCandidateAction("upgrade");
    }
    // Restore the order-summary (review) step when deep-linked back to it.
    if (searchParams.get("step") === "review") setPurchaseStep("review");
    // Returning from a canceled Stripe checkout — show a non-blocking notice and
    // strip the flag from the URL so a refresh doesn't keep re-showing it.
    if (searchParams.get("checkout_canceled") === "1") {
      setCheckoutCanceled(true);
      const cleaned = new URLSearchParams(searchParamsString);
      cleaned.delete("checkout_canceled");
      const qs = cleaned.toString();
      window.history.replaceState({}, "", qs ? `?${qs}` : window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParamsString]);

  // Auto-checkout — fire once the user is known. Kept separate from the param
  // parsing above so a recreated handleCheckout never re-applies URL state.
  useEffect(() => {
    const autoCheckout = searchParams.get("auto_checkout") === "true";
    if (autoCheckout && userId && !isLoadingUser && !isProcessingAutoCheckout) {
      const plan = searchParams.get("plan");
      window.history.replaceState({}, "", window.location.pathname);
      handleCheckout(userId, plan || undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParamsString, userId, isLoadingUser, handleCheckout, isProcessingAutoCheckout]);

  useEffect(() => {
    try {
      sessionStorage.removeItem(LEGACY_CART_STORAGE_KEY);
    } catch {
      /* sessionStorage unavailable: non-fatal */
    }
  }, []);

  // If the user redirects to Stripe and then hits Back, the page is restored
  // from the bfcache with these loading flags still true — leaving the order
  // summary stuck on "Processing". Clear them whenever the page is re-shown.
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setIsProcessingAutoCheckout(false);
      setIsManualCheckoutLoading(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }: any) => {
      const uid = data.user?.id || null;
      setUserId(uid);
      if (uid) {
        const [journeysRes, profileRes] = await Promise.all([
          supabase
            .from("journeys")
            .select("journey_type, subscription_tier, created_at, updated_at")
            .eq("user_id", uid),
          supabase
            .from("user_profiles")
            .select("profile_details, created_at")
            .eq("id", uid)
            .maybeSingle(),
        ]);

        const journeys = journeysRes.data || [];
        setUserJourneys(journeys);
        const profile = profileRes.data;

        const tiersMap: Record<string, string> = {};
        const datesMap: Record<string, string> = {};

        journeys.forEach((journey) => {
          const raw = String(journey.journey_type || "").toLowerCase();
          const tier = journey.subscription_tier || "free";
          tiersMap[raw] = tier;
          tiersMap[raw.replace(/[-_]/g, "")] = tier;
          tiersMap[raw.replace("-", "_")] = tier;
          tiersMap[raw.replace("_", "-")] = tier;
          if (journey.created_at) {
            datesMap[raw] = journey.created_at;
            datesMap[raw.replace(/[-_]/g, "")] = journey.created_at;
            datesMap[raw.replace("-", "_")] = journey.created_at;
            datesMap[raw.replace("_", "-")] = journey.created_at;
          }

          // Base entries ("ir5", "ir1", "ir2") come from each category's slot-1 journey,
          // parsed by category (no "contains 5 / contains 1" guessing, which filed IR-2
          // and F-1 rows under the wrong category).
          const parsed = parseJourneyKey(raw);
          const baseKey = parsed.key ? journeyKeyForSlot(parsed.base, 1) : "";
          if (baseKey && parsed.slot === 1) {
            tiersMap[baseKey] = tier;
            if (journey.created_at) datesMap[baseKey] = journey.created_at;
          }
        });

        // Fallback for base keys if only candidate journeys exist
        journeys.forEach(
          (journey: { journey_type?: string; subscription_tier?: string; created_at?: string }) => {
            const parsed = parseJourneyKey(String(journey.journey_type || ""));
            if (!parsed.key) return;
            const baseKey = journeyKeyForSlot(parsed.base, 1);
            const tier = journey.subscription_tier || "free";
            if (!tiersMap[baseKey] && tier !== "free") {
              tiersMap[baseKey] = tier;
              if (journey.created_at) datesMap[baseKey] = journey.created_at;
            }
          }
        );

        setJourneyTiers(tiersMap);
        setJourneyStartDates(datesMap);

        // Auto-select IR-5 if user has active IR-5 journey and no active IR-1 or explicit URL parameter
        const hasActiveIr5InJourneys = Object.keys(tiersMap).some(
          (k) => parseJourneyKey(k).base === "IR-5" && tiersMap[k] !== "free"
        );
        const hasActiveIr1InJourneys = Boolean(tiersMap.ir1 && tiersMap.ir1 !== "free");
        if (hasActiveIr5InJourneys && !hasActiveIr1InJourneys && typeof window !== "undefined") {
          const explicitVisaParam = new URLSearchParams(window.location.search).get("visa");
          if (!explicitVisaParam) {
            setVisa("IR-5");
          }
        }

        const purchaseDate =
          (profile?.profile_details as any)?.plan_purchase_date || profile?.created_at || null;
        setAccountPlanPurchaseDate(purchaseDate);
      }
      setIsLoadingUser(false);
    });
  }, []);

  // Layout tokens
  const W = "px-4 sm:px-6 lg:px-10 max-w-[1440px] mx-auto";
  const eyebrow = "text-[12px] tracking-[0.15em] uppercase font-bold text-primary mt-0.5";
  const secBtn =
    "px-4 py-[8px] rounded-full text-[13px] font-medium cursor-pointer transition-colors border border-border bg-card hover:bg-muted/40 text-foreground inline-flex items-center gap-2";

  // Parent eligibility guard for > 2 total parents
  const isParentEligibilityBlocked = isIr5 && totalEffectiveParents > 2 && !isEligibilityConfirmed;

  // Checkout button (shared)
  const checkoutBtn = (
    <div className="flex flex-col gap-1.5">
      {isLoadingUser ? (
        <button
          disabled
          className="bg-primary/50 w-full cursor-not-allowed rounded-full px-5 py-[11px] text-center text-[14px] font-semibold text-white/70"
        >
          Loading...
        </button>
      ) : isParentEligibilityBlocked ? (
        <button
          type="button"
          onClick={() => {
            showToast(
              "Please confirm legal eligibility for all additional parents before checkout.",
              "error"
            );
            const disclaimerEl = document.getElementById("parent-eligibility-disclaimer");
            if (disclaimerEl) {
              disclaimerEl.scrollIntoView({ behavior: "smooth", block: "center" });
            }
          }}
          className="w-full cursor-pointer rounded-full bg-amber-600 px-5 py-[11px] text-center text-[13.5px] font-semibold text-white shadow-sm transition-all hover:bg-amber-700"
        >
          Confirm Eligibility to Continue →
        </button>
      ) : userId ? (
        <CheckoutButton
          productTier={mode === "plans" && selectedPlan !== "free" ? selectedPlan : undefined}
          visaCategory={visa}
          candidateCount={isMultiCandidate ? (isUpgradingCandidate ? 1 : candidateCount) : 1}
          candidateId={
            isUpgradingCandidate && activeUpgradeCandidate ? activeUpgradeCandidate.id : undefined
          }
          action={
            isUpgradingThisJourney
              ? "upgrade"
              : isAddingCandidate ||
                  (hasActiveMultiCandidate && multiCandidateAction === "add_candidate")
                ? "add_candidate"
                : undefined
          }
          upgradeTotal={currentPlanUpgradeDiff?.totalNewCommitment}
          newMonthlyPrice={currentPlanUpgradeDiff?.newMonthlyRate}
          userId={userId}
          onLoadingChange={setIsManualCheckoutLoading}
          className="bg-primary hover:bg-primary/90 w-full rounded-full px-5 py-[11px] text-center text-[14px] font-semibold text-white"
        >
          {isUpgradingThisJourney ? `Continue to Upgrade →` : `Continue to Secure Checkout →`}
        </CheckoutButton>
      ) : (
        <Link
          href={`/login?redirect=${encodeURIComponent(`/pricing?auto_checkout=true&plan=${selectedPlan}&visa=${encodeURIComponent(visa)}&candidate_count=${candidateCount}${isUpgradingCandidate && activeUpgradeCandidate ? `&candidate_id=${encodeURIComponent(activeUpgradeCandidate.id)}` : ""}`)}`}
          className="bg-primary hover:bg-primary/90 block w-full rounded-full px-5 py-[11px] text-center text-[14px] font-semibold text-white"
        >
          Sign in to Checkout ({activeExplorerCard?.code || activeVisaCategory.id}) →
        </Link>
      )}
      <p className="text-muted-foreground text-center text-[11px]">Secure checkout via Stripe</p>
    </div>
  );

  // Order-summary header — a cart glyph with a live item-count badge, matching
  // the pattern shoppers expect from any standard cart. `info` (how the total is
  // worked out) shows in a tooltip beside the title instead of repeating it in
  // the summary body; it also opens on tap, since touch has no hover.
  const summaryHeader = (count: number, info?: React.ReactNode) => (
    <div className="border-border mb-4 flex items-center gap-2.5 border-b pb-3">
      <span className="relative inline-flex shrink-0">
        <ShoppingCart className="text-primary h-[18px] w-[18px]" strokeWidth={2} />
        {count > 0 && (
          <span className="bg-primary absolute -top-1.5 -right-1.5 inline-flex h-[15px] min-w-[15px] items-center justify-center rounded-full px-1 text-[9px] leading-none font-bold text-white tabular-nums">
            {count}
          </span>
        )}
      </span>
      <span className="text-muted-foreground text-[11px] font-bold tracking-widest uppercase">
        Order Summary
      </span>
      {info && (
        <TooltipProvider delayDuration={100}>
          <Tooltip open={summaryInfoOpen} onOpenChange={setSummaryInfoOpen}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => setSummaryInfoOpen((o) => !o)}
                className="text-muted-foreground hover:text-foreground inline-flex cursor-pointer items-center border-0 bg-transparent p-0 transition-colors"
                aria-label="How your total is calculated"
              >
                <Info className="h-3.5 w-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent
              side="bottom"
              align="start"
              className="max-w-[260px] text-[11.5px] leading-relaxed"
            >
              {info}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
    </div>
  );

  // Compact checkout control for the mobile sticky bar — same auth/loading
  // branches as checkoutBtn, minus the caption so it fits on one line.
  const mobileCheckoutButton = isLoadingUser ? (
    <button
      disabled
      className="bg-primary/50 w-full cursor-not-allowed rounded-full px-4 py-2.5 text-center text-[13px] font-semibold text-white/70"
    >
      Loading...
    </button>
  ) : isParentEligibilityBlocked ? (
    <button
      type="button"
      onClick={() => {
        showToast(
          "Please confirm legal eligibility for all additional parents before checkout.",
          "error"
        );
        const disclaimerEl = document.getElementById("parent-eligibility-disclaimer");
        if (disclaimerEl) {
          disclaimerEl.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }}
      className="w-full cursor-pointer rounded-full bg-amber-600 px-4 py-2.5 text-center text-[12.5px] font-semibold text-white"
    >
      Confirm Eligibility →
    </button>
  ) : userId ? (
    <CheckoutButton
      productTier={mode === "plans" && selectedPlan !== "free" ? selectedPlan : undefined}
      visaCategory={visa}
      candidateCount={isMultiCandidate ? (isUpgradingCandidate ? 1 : candidateCount) : 1}
      candidateId={
        isUpgradingCandidate && activeUpgradeCandidate ? activeUpgradeCandidate.id : undefined
      }
      action={
        isUpgradingThisJourney
          ? "upgrade"
          : isAddingCandidate ||
              (hasActiveMultiCandidate && multiCandidateAction === "add_candidate")
            ? "add_candidate"
            : undefined
      }
      upgradeTotal={currentPlanUpgradeDiff?.totalNewCommitment}
      newMonthlyPrice={currentPlanUpgradeDiff?.newMonthlyRate}
      userId={userId}
      onLoadingChange={setIsManualCheckoutLoading}
      className="bg-primary hover:bg-primary/90 w-full rounded-full px-4 py-2.5 text-center text-[13px] font-semibold text-white"
    >
      {isUpgradingThisJourney ? `Upgrade →` : `Checkout →`}
    </CheckoutButton>
  ) : (
    <Link
      href={`/login?redirect=${encodeURIComponent(`/pricing?auto_checkout=true&plan=${selectedPlan}&visa=${encodeURIComponent(visa)}&candidate_count=${candidateCount}${isUpgradingCandidate && activeUpgradeCandidate ? `&candidate_id=${encodeURIComponent(activeUpgradeCandidate.id)}` : ""}`)}`}
      className="bg-primary hover:bg-primary/90 block w-full rounded-full px-4 py-2.5 text-center text-[13px] font-semibold text-white"
    >
      Sign in ({activeExplorerCard?.code || activeVisaCategory.id}) →
    </Link>
  );

  // Mobile-only sticky checkout bar. On phones the summary aside stacks well
  // below the content, so the running total + checkout would otherwise be out
  // of reach — this keeps them pinned to the viewport (standard cart behavior).
  const mobileSummaryBar = (count: number, total: number) => (
    <div className="border-border bg-card/95 fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_24px_rgba(0,0,0,0.10)] backdrop-blur-md lg:hidden">
      <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 py-3">
        <span className="relative inline-flex shrink-0">
          <ShoppingCart className="text-primary h-6 w-6" strokeWidth={2} />
          {count > 0 && (
            <span className="bg-primary absolute -top-1.5 -right-1.5 inline-flex h-[16px] min-w-[16px] items-center justify-center rounded-full px-1 text-[9.5px] leading-none font-bold text-white tabular-nums">
              {count}
            </span>
          )}
        </span>
        <div className="min-w-0 leading-tight">
          <div className="text-muted-foreground text-[10px] tracking-wide uppercase">Total</div>
          <div className="text-primary mt-0.5 text-[19px] leading-none font-bold tracking-tight">
            ${total}
          </div>
        </div>
        <div className="ml-auto w-[150px] shrink-0 min-[420px]:w-[190px]">
          {mobileCheckoutButton}
        </div>
      </div>
    </div>
  );

  const reviewItemCount = currentPlanData.id !== "free" ? 1 : 0;

  return (
    <div className="text-foreground selection:bg-primary/20 min-h-[100dvh] overflow-x-hidden pb-12 font-sans sm:pb-20">
      {/* ── Mode Toggle ──────────────────────────────────────────────────────── */}
      {/* The tab bar is hidden while the page sells journey plans only (a lone
          "Journey Plans" tab added nothing). Toggle SHOW_INDIVIDUAL_RESOURCE_TABS
          to bring it back with the resource tabs. */}
      <div className={`${W} pt-[88px] pb-0`}>
        {SHOW_INDIVIDUAL_RESOURCE_TABS && (
          <nav
            className="border-border/40 flex scrollbar-none items-center justify-between gap-4 overflow-x-auto border-b px-1 sm:justify-start sm:gap-8 md:grid md:grid-cols-4 md:gap-1 md:px-0"
            aria-label="Pricing mode"
          >
            {(
              [
                {
                  id: "plans" as const,
                  label: "Journey Plans",
                  sub: "Full roadmap guidance",
                },
                {
                  id: "tools" as const,
                  label: RESOURCE_TABS.tools.label,
                  sub: RESOURCE_TABS.tools.sub,
                },
                {
                  id: "guides" as const,
                  label: RESOURCE_TABS.guides.label,
                  sub: RESOURCE_TABS.guides.sub,
                },
                {
                  id: "services" as const,
                  label: RESOURCE_TABS.services.label,
                  sub: RESOURCE_TABS.services.sub,
                },
              ] as const
            ).map(({ id, label, sub }) => (
              <button
                key={id}
                onClick={() => {
                  setMode(id);
                  setPurchaseStep("browse");
                }}
                className={`group relative shrink-0 cursor-pointer px-1 py-3 text-left text-sm transition-all md:rounded-t-[10px] md:px-6 md:pt-2 md:pb-3 ${
                  mode === id ? "md:bg-primary/[0.07]" : "hover:bg-muted/40"
                }`}
              >
                <span
                  className={`block text-[13px] font-bold tracking-tight transition-colors sm:text-[15px] ${
                    mode === id
                      ? "text-primary"
                      : "text-muted-foreground/60 group-hover:text-foreground"
                  }`}
                >
                  {label}
                </span>
                <span
                  className={`mt-0.5 hidden text-[11px] font-medium transition-colors md:block ${
                    mode === id ? "text-primary/60" : "text-muted-foreground/35"
                  }`}
                >
                  {sub}
                </span>
                {mode === id && (
                  <span className="bg-primary absolute right-0 bottom-0 left-0 h-[2.5px] rounded-full md:bottom-[-2px] md:h-[3px] md:rounded-t-full" />
                )}
              </button>
            ))}
          </nav>
        )}
      </div>

      {/* ── Checkout-canceled notice — shown when the user returns from Stripe
          without paying. Non-blocking; their selection is preserved. ───────── */}
      {checkoutCanceled && (
        <div className={`${W} pt-4`}>
          <div className="flex items-start gap-3 rounded-[14px] border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-900/20">
            <IcoInfo className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="flex-1 text-[13px] leading-relaxed text-amber-800 dark:text-amber-300">
              <strong className="font-semibold">Checkout canceled, no charge was made.</strong> Your
              selection is saved below. Continue whenever you&apos;re ready.
            </div>
            <button
              onClick={() => setCheckoutCanceled(false)}
              className="shrink-0 rounded-full p-1 text-amber-600 transition-colors hover:bg-amber-100 dark:text-amber-400 dark:hover:bg-amber-900/40"
              aria-label="Dismiss"
            >
              <IconX className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
  JOURNEY PLANS — BROWSE
  ═══════════════════════════════════════════════════════════════════════ */}
      {mode === "plans" && purchaseStep === "browse" && (
        <div className="animate-in fade-in duration-300">
          {/* ═══════════════════════════════════════════════════════════════════
    STEP 1 — CHOOSE JOURNEY
    ═══════════════════════════════════════════════════════════════════ */}
          {!visa || isChangingJourney ? (
            <section className={`${W} pt-7 pb-8`}>
              {/* Hero */}
              <div className={eyebrow}>Journey Plans</div>

              <Header
                title="Choose your immigration journey"
                category="navSections"
                fullWidth
                noTopPadding
              ></Header>

              <p className="page-description text-muted-foreground mt-2">
                Select the journey that matches your immigration case to see the plans, tools, and
                guidance available for you.
              </p>

              {/* Upgrade available notice for IR-1 */}
              {/* {canUpgradeIr1 && (
                <div className="mt-5 flex flex-col gap-2.5 rounded-2xl border border-emerald-200/90 bg-emerald-50/80 p-4 text-xs text-emerald-900 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      You have an active <strong>IR-1 Spouse Visa</strong> journey (
                      <strong className="capitalize">{journeyTiers.ir1}</strong> plan). You can
                      upgrade to a higher plan anytime.
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        const ir1Card = EXPLORER_CARDS.find(
                          (c) => c.code.includes("IR-1") || c.slug === "ir-1"
                        );
                        if (ir1Card) setVisa(ir1Card.code);
                        setIsChangingJourney(false);
                        setCandidateCount(1);
                        setIsEligibilityConfirmed(true);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 font-semibold text-primary hover:underline"
                    >
                      Upgrade IR-1 Plan →
                    </button>
                    <span className="text-emerald-300">|</span>
                    <Link
                      href="/my-journeys"
                      className="inline-flex items-center gap-1 text-emerald-700 hover:underline"
                    >
                      My Journeys
                    </Link>
                  </div>
                </div>
              )} */}

              {/* Journey Cards */}
              <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-3">
                {EXPLORER_CARDS.map((card) => {
                  // A live journey is buyable only while its category is on sale
                  // (AVAILABLE_VISA_IDS, from lib/pricing/journeyCategories.ts).
                  const isLive =
                    card.status === "Live" && Boolean(card.href) && AVAILABLE_VISA_IDS.includes(card.code);
                  const isSelected = card.code === visa;
                  const isIr1Card =
                    card.code.includes("IR-1") ||
                    card.code.includes("CR-1") ||
                    card.slug === "ir-1";
                  // Every multi-candidate category (IR-5, IR-2 / CR-2, F-4) shares one rule:
                  // its slot-1 journey tier, or this page's candidates when it is selected.
                  const isMultiCard = isMultiCandidateCategory(card.code);
                  const cardBaseTier = isMultiCard
                    ? journeyTiers[journeyKeyForSlot(card.code, 1)]
                    : undefined;
                  const isCardPaid = Boolean(cardBaseTier && cardBaseTier !== "free");
                  const isCardSelectedCategory =
                    journeyBaseCategory(card.code) === journeyBaseCategory(canonicalVisa);
                  // Only a one-person journey (IR-1: one spouse) can be "maxed out". A
                  // multi-candidate journey (IR-5, IR-2, F-4) can always add another person,
                  // whatever plan the existing ones are on.
                  const isCardExecutiveMaxed = !isMultiCard && isIr1Card && isIr1Executive;

                  const hasActiveCardJourney = isMultiCard
                    ? Boolean(
                        isCardPaid ||
                        (isCardSelectedCategory && upgradableCategoryCandidates.length > 0)
                      )
                    : false;

                  const canUpgradeCard = isMultiCard
                    ? isCardSelectedCategory
                      ? canUpgradeMultiCandidate
                      : Boolean(isCardPaid && cardBaseTier?.toLowerCase() !== "executive")
                    : false;

                  const topRightSlot = isSelected ? (
                    <span className="inline-flex items-center rounded-full bg-[#0d7a5c] p-1.5 text-[10.5px] font-bold tracking-wide text-white uppercase shadow-sm">
                      <IconCheck className="h-3 w-3" strokeWidth={3} />
                    </span>
                  ) : isCardExecutiveMaxed ? (
                    <JourneyPlanBadge tier="executive" iconOnly={true} />
                  ) : canUpgradeIr1 && isIr1Card && !isCardExecutiveMaxed ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-1 text-[10.5px] font-bold tracking-wide text-emerald-800 uppercase shadow-sm">
                      Upgrade Available
                    </span>
                  ) : isMultiCard && hasActiveCardJourney && !isCardExecutiveMaxed ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-teal-300 bg-teal-100 px-2.5 py-1 text-[10.5px] font-bold tracking-wide text-teal-800 uppercase shadow-sm">
                      {canUpgradeCard ? "Upgrade Available" : "Active Plan"}
                    </span>
                  ) : null;

                  return (
                    <div key={card.code} className="relative rounded-[1.35rem]">
                      <ExplorerJourneyCard
                        card={card}
                        isSelected={isSelected}
                        topRightSlot={topRightSlot}
                        isExecutiveMaxed={isCardExecutiveMaxed}
                        onSelect={
                          isLive
                            ? () => {
                                setVisa(card.code);
                                // Already on the highest plan: open its plans to look only.
                                setViewOnlyVisa(isCardExecutiveMaxed ? card.code : null);
                                setPurchaseStep("browse");
                                setIsChangingJourney(false);
                                setCandidateCount(1);
                                setIsEligibilityConfirmed(true);
                              }
                            : undefined
                        }
                      />
                    </div>
                  );
                })}
              </div>

              {/* Supporting note */}
              {/* <div className="mt-6 flex items-center gap-3">
                <span className="text-muted-foreground/50 text-[12px]">·</span>
                <span className="text-muted-foreground text-[12px]">
                  Select a journey to continue to available plans.
                </span>
              </div> */}
            </section>
          ) : (
            <>
              {/* ═════════════════════════════════════════════════════════════════
          STEP 2 — PLAN SELECTION HERO
          ═════════════════════════════════════════════════════════════════ */}
              <section className={`${W} pt-7 pb-6`}>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  {/* Hero copy */}
                  <div className="flex-1">
                    <div className="mb-4 flex flex-wrap items-center gap-2">
                      <button
                        className="text-muted-foreground hover:text-foreground inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-[13.5px] font-medium transition-colors"
                        onClick={() => {
                          setIsChangingJourney(true);
                          window.scrollTo({ top: 0 });
                        }}
                      >
                        <ArrowLeft className="h-4 w-4" />
                        Back to Journeys
                      </button>
                      <span className="text-muted-foreground/40 text-xs">·</span>
                      <div className={eyebrow}>Journey Plans</div>
                    </div>

                    <h1 className="page-heading m-0">
                      Choose your plan for{" "}
                      <span className="text-primary dark:text-brand-text">
                        {activeExplorerCard
                          ? `${activeExplorerCard.code} ${activeExplorerCard.title}`
                          : activeVisaCategory.label}
                      </span>
                    </h1>

                    <p className="page-description text-muted-foreground mt-2">
                      {isViewOnly
                        ? "Compare what each plan includes for this journey."
                        : "Pick the level of guidance, tools, and support that fits your case."}
                    </p>
                  </div>
                </div>

                {isViewOnly && (
                  <div className="mt-4 flex items-start gap-2.5 rounded-[18px] border border-line bg-success-soft px-4 py-3 text-[13px] text-default">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                    <span>
                      This journey is on <strong>Executive</strong>, our highest plan, so it already
                      includes everything below. You can compare the plans here, but there is
                      nothing to buy.
                    </span>
                  </div>
                )}

                {/* Controls Bar: Compare plans & Government fees on left, Action Switcher on right */}
                <div className="mt-4 -ml-1 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      className={`${secBtn} shrink-0`}
                      onClick={() => setComparePlansOpen(true)}
                    >
                      <IcoTableCompare className="h-4 w-4 opacity-60" />
                      Compare plans
                    </button>
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground/40 text-[12px]">·</span>
                      <span className="text-muted-foreground text-[12px]">
                        Government fees are not included in any plan
                      </span>
                    </div>
                  </div>

                  {/* IR-5 / Multi-Candidate Action Switcher & Beneficiary Selector */}
                  <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                    {isViewOnly && (
                      <span className="rounded-full bg-teal-100 px-3 py-1 text-[11px] font-semibold text-teal-800 dark:bg-teal-900/50 dark:text-teal-200">
                        Highest Plan (Executive)
                      </span>
                    )}
                    {!isViewOnly &&
                      isMultiCandidate &&
                      hasActiveMultiCandidate &&
                      (canUpgradeMultiCandidate ? (
                        <div className="bg-card border-border inline-flex shrink-0 rounded-xl border p-1 shadow-xs">
                          <button
                            type="button"
                            onClick={() => setMultiCandidateAction("upgrade")}
                            className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                              multiCandidateAction === "upgrade"
                                ? "bg-primary text-white shadow-xs"
                                : "text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            <Zap className="h-3.5 w-3.5" />
                            <span>Upgrade Existing Plan</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setMultiCandidateAction("add_candidate")}
                            className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                              multiCandidateAction === "add_candidate"
                                ? "bg-primary text-white shadow-xs"
                                : "text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            <Users className="h-3.5 w-3.5" />
                            <span>{candidateTerm.addAction}</span>
                          </button>
                        </div>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full bg-teal-100 px-3 py-1 text-[11px] font-semibold text-teal-800 dark:bg-teal-900/50 dark:text-teal-200"
                          title={`Your current ${candidateTerm.plural.toLowerCase()} are already on Executive, so this adds a new one.`}
                        >
                          <Users className="h-3.5 w-3.5" />
                          {candidateTerm.addAction}
                        </span>
                      ))}

                    {/* Beneficiary selector dropdown for IR-5 / Multi-Candidate Upgrade */}
                    {!isViewOnly &&
                      isUpgradingCandidate &&
                      activeUpgradeCandidate &&
                      upgradableCategoryCandidates.length > 1 && (
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="text-muted-foreground shrink-0 text-[11.5px] font-medium">
                            Beneficiary:
                          </span>
                          <CustomDropdown
                            value={selectedUpgradeCandidateId || activeUpgradeCandidate.id}
                            onChange={(val) => setSelectedUpgradeCandidateId(val)}
                            options={beneficiaryUpgradeOptions}
                            placeholder="Select Beneficiary"
                            className="w-auto"
                            maxLabelWidth="max-w-[120px] sm:max-w-[160px]"
                            triggerClassName="!min-h-[32px] !h-[32px] !w-auto !py-1 !px-2.5 !gap-1.5 !text-xs !font-bold !rounded-full !border !border-border !bg-card text-foreground shadow-xs hover:border-primary/50"
                          />
                        </div>
                      )}
                  </div>
                </div>

                {/* Checkout error if present */}
                {checkoutError && (
                  <div className="mt-3 flex w-full items-start gap-3 rounded-xl border border-red-100 bg-red-50 p-4">
                    <svg
                      className="mt-0.5 h-5 w-5 shrink-0 text-red-500"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>

                    <p className="text-sm text-red-700">{checkoutError}</p>
                  </div>
                )}
              </section>

              {/* ═════════════════════════════════════════════════════════════════
          PLAN CARDS — FULL WIDTH
          ═════════════════════════════════════════════════════════════════ */}
              <div className={`${W}`}>
                {/* Multi-Candidate Selector, Action Switcher & Eligibility Disclaimer */}
                {isMultiCandidate && !isUpgradingCandidate && !isViewOnly && (
                  <div className="mb-8 space-y-4">
                    {/* Candidate Selector Card - only shown when adding a candidate or on initial purchase */}
                    {!isUpgradingCandidate && (
                      <div className="border-border bg-card rounded-[22px] border p-5 shadow-sm sm:p-6">
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                          <div className="lg:max-w-xl">
                            <div className="flex items-center gap-2">
                              <span className="bg-primary/10 text-primary flex h-7 w-7 items-center justify-center rounded-full">
                                <Users className="h-4 w-4" />
                              </span>
                              <h3 className="text-foreground text-[17px] font-bold">
                                {isAddingCandidate ||
                                (hasActiveMultiCandidate &&
                                  multiCandidateAction === "add_candidate")
                                  ? candidateTerm.addHeaderTitle
                                  : candidateTerm.headerTitle}
                              </h3>
                              {/* <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                                IR-5 Visa
                              </span> */}
                            </div>
                            <p className="text-muted-foreground mt-1 text-[13px]">
                              {isAddingCandidate ||
                              (hasActiveMultiCandidate && multiCandidateAction === "add_candidate")
                                ? candidateTerm.addDescription
                                : candidateTerm.questionText}
                            </p>
                          </div>

                          {/* Counter and presets */}
                          <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto pb-1 sm:gap-2 sm:pb-0">
                            {[1, 2, 3, 4].map((count) => (
                              <button
                                key={count}
                                type="button"
                                onClick={() => {
                                  setCandidateCount(count);
                                  if (count <= 2 || !isIr5) {
                                    setIsEligibilityConfirmed(true);
                                  }
                                }}
                                className={`rounded-xl px-3 py-1.5 text-[12.5px] font-semibold whitespace-nowrap transition-all sm:px-3.5 sm:py-2 sm:text-[13px] ${
                                  candidateCount === count
                                    ? "bg-primary ring-primary/20 text-white shadow-sm ring-2"
                                    : "border-border bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground border"
                                }`}
                              >
                                {count}{" "}
                                {count === 1 ? candidateTerm.singular : candidateTerm.plural}
                              </button>
                            ))}

                            {/* Stepper for 5+ or precise adjusting */}
                            <div className="border-border bg-muted/20 flex shrink-0 items-center rounded-xl border p-1">
                              <button
                                type="button"
                                disabled={candidateCount <= 1}
                                onClick={() => {
                                  const next = Math.max(1, candidateCount - 1);
                                  setCandidateCount(next);
                                  if (next <= 2 || !isIr5) setIsEligibilityConfirmed(true);
                                }}
                                className="text-muted-foreground hover:bg-card hover:text-foreground flex h-7 w-7 items-center justify-center rounded-lg disabled:opacity-30 disabled:hover:bg-transparent sm:h-8 sm:w-8"
                                title={`Decrease ${candidateTerm.singular.toLowerCase()} count`}
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="text-foreground min-w-[26px] px-1 text-center text-[13px] font-bold sm:min-w-[30px] sm:px-2">
                                {candidateCount}
                              </span>
                              <button
                                type="button"
                                disabled={candidateCount >= 8}
                                onClick={() => {
                                  const next = Math.min(8, candidateCount + 1);
                                  setCandidateCount(next);
                                  if (isIr5 && next > 2 && candidateCount <= 2) {
                                    setIsEligibilityConfirmed(false);
                                  }
                                }}
                                className="text-muted-foreground hover:bg-card hover:text-foreground flex h-7 w-7 items-center justify-center rounded-lg disabled:opacity-30 disabled:hover:bg-transparent sm:h-8 sm:w-8"
                                title={`Increase ${candidateTerm.singular.toLowerCase()} count`}
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Dynamic multiplier note */}
                        <div className="border-border/60 text-muted-foreground mt-4 flex flex-wrap items-center justify-start gap-2 border-t pt-3 text-[12px]">
                          <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span>
                            <strong>100% Isolated Roadmaps & Document Vaults:</strong>{" "}
                            {candidateTerm.roadmapNote}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Disclaimer when totalEffectiveParents > 2 (IR-5 statutory requirement) */}
                    {!isUpgradingCandidate && isIr5 && totalEffectiveParents > 2 && (
                      <div
                        id="parent-eligibility-disclaimer"
                        className={`rounded-[22px] border p-5 transition-all duration-200 ${
                          isEligibilityConfirmed
                            ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-950 dark:text-emerald-100"
                            : "border-amber-500/40 bg-amber-500/10 text-amber-950 ring-2 ring-amber-500/20 dark:text-amber-100"
                        }`}
                      >
                        <div className="flex items-start gap-3.5">
                          <div
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                              isEligibilityConfirmed
                                ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                                : "bg-amber-500/20 text-amber-600 dark:text-amber-400"
                            }`}
                          >
                            {isEligibilityConfirmed ? (
                              <CheckCircle2 className="h-5 w-5" />
                            ) : (
                              <AlertTriangle className="h-5 w-5" />
                            )}
                          </div>
                          <div className="flex-1 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h4 className="text-[15px] font-bold">
                                {isEligibilityConfirmed
                                  ? "Eligibility Verified for All Beneficiary Parents"
                                  : "Important: Confirm Stepparent / Adoptive Parent Eligibility"}
                              </h4>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  isEligibilityConfirmed
                                    ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                                    : "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                                }`}
                              >
                                {isAddingAnotherParent
                                  ? `${totalEffectiveParents} Total Parents (${candidateCount} being added)`
                                  : `${candidateCount} Parents Selected`}
                              </span>
                            </div>

                            <p className="text-[13px] leading-relaxed opacity-90">
                              Under USCIS regulations, you can petition for biological parents,
                              stepparents, and adoptive parents. However, strict statutory criteria
                              must be satisfied before filing Form I-130:
                            </p>

                            <div className="grid grid-cols-1 gap-2.5 pt-1 text-[12.5px] sm:grid-cols-2">
                              <div className="bg-background/50 rounded-xl border border-black/5 p-3 dark:border-white/10">
                                <strong className="text-foreground block text-[13px]">
                                  Stepparents (INA § 101(b)(1)(B))
                                </strong>
                                <span className="text-muted-foreground mt-0.5 block">
                                  The marriage between your biological parent and stepparent must
                                  have occurred <strong>before you turned 18</strong>.
                                </span>
                              </div>
                              <div className="bg-background/50 rounded-xl border border-black/5 p-3 dark:border-white/10">
                                <strong className="text-foreground block text-[13px]">
                                  Adoptive Parents (INA § 101(b)(1)(E))
                                </strong>
                                <span className="text-muted-foreground mt-0.5 block">
                                  The adoption must have been legally finalized{" "}
                                  <strong>before you turned 16</strong>, with at least 2 years of
                                  legal custody.
                                </span>
                              </div>
                            </div>

                            {/* Checkbox confirmation */}
                            <div className="mt-3 pt-2">
                              <label className="flex cursor-pointer items-center gap-3 select-none">
                                <input
                                  type="checkbox"
                                  checked={isEligibilityConfirmed}
                                  onChange={(e) => setIsEligibilityConfirmed(e.target.checked)}
                                  className="border-border text-primary focus:ring-primary h-4 w-4 shrink-0 rounded"
                                />
                                <span className="text-[13px] leading-snug font-medium">
                                  I confirm that all beneficiary parents meet USCIS statutory
                                  eligibility criteria before purchasing journey plan.
                                </span>
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {isPricePending && (
                  <div className="mb-5 flex items-start gap-2.5 rounded-[18px] border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-[13px] text-amber-950 dark:text-amber-100">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      Prices for this journey are not final yet. The amounts shown are placeholders
                      and may change before launch.
                    </span>
                  </div>
                )}

                {(() => {
                  const TIER_RANK: Record<string, number> = {
                    free: 0,
                    basic: 1,
                    premium: 2,
                    executive: 3,
                  };

                  const activeTierRank = TIER_RANK[selectedJourneyTier] ?? 0;

                  return (
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                      {paidPlans.map((plan) => {
                        const tc = TIER[plan.id as TierKey];

                        const isSelected = selectedPlan === plan.id;

                        const planRank = TIER_RANK[plan.id] ?? 0;

                        // View only: the journey is on Executive; every plan is just shown.
                        const isCurrentPlan = isViewOnly
                          ? plan.id === "executive"
                          : isUpgradingThisJourney && plan.id === selectedJourneyTier;

                        const isDowngrade = isViewOnly
                          ? plan.id !== "executive"
                          : isUpgradingThisJourney && planRank < activeTierRank;

                        const isUpgrade =
                          !isViewOnly &&
                          isUpgradingThisJourney &&
                          activeTierRank > 0 &&
                          planRank > activeTierRank;

                        const upgradeDiff = isViewOnly ? null : getPlanUpgradeDiff(plan);

                        return (
                          <article
                            key={plan.id}
                            className={`${tc.cardBg} relative flex flex-col rounded-[24px] border p-6 transition-all duration-200 ${
                              isViewOnly
                                ? isCurrentPlan
                                  ? `${tc.selBorder} ${tc.ring}`
                                  : tc.border
                                : isDowngrade
                                ? "cursor-not-allowed opacity-50"
                                : `cursor-pointer ${
                                    isSelected
                                      ? `${tc.selBorder} ${tc.ring} ${tc.glow}`
                                      : `${tc.border} hover:-translate-y-0.5 hover:shadow-lg`
                                  }`
                            }`}
                            onClick={() => {
                              if (!isDowngrade && !isViewOnly) {
                                setSelectedPlan(plan.id);
                              }
                            }}
                          >
                            {/* Top-right badges & selection status */}
                            <div className="absolute top-4 right-4 flex items-center gap-2">
                              {/* Current plan badge */}
                              {isCurrentPlan && (
                                <div className="rounded-full border border-green-300 bg-green-100 px-2.5 py-1 text-[10px] font-bold tracking-[0.06em] text-green-700 uppercase">
                                  Current Plan
                                </div>
                              )}

                              {/* Upgrade badge */}
                              {!isCurrentPlan && isUpgrade && (
                                <div className="rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-1 text-[10px] font-bold tracking-[0.06em] text-emerald-800 uppercase">
                                  Upgrade
                                </div>
                              )}

                              {/* Most popular badge */}
                              {!isViewOnly && !isCurrentPlan && !isUpgrade && plan.recommended && !isDowngrade && (
                                <div
                                  className={`rounded-full px-2.5 py-1 text-[10px] font-bold tracking-[0.06em] uppercase ${tc.badgeBg} ${tc.badgeText}`}
                                >
                                  Most Popular
                                </div>
                              )}

                              {/* Selected check */}
                              {!isViewOnly && isSelected && !isCurrentPlan && !isDowngrade && (
                                <div
                                  className={`flex h-6 w-6 items-center justify-center rounded-full shadow-sm ${tc.btn}`}
                                >
                                  <IconCheck className="h-3.5 w-3.5" />
                                </div>
                              )}
                            </div>

                            {/* Icon + Name + Price */}
                            <div className="mb-4 -ml-3 flex items-center gap-0">
                              <span
                                aria-hidden="true"
                                className={`plan-icon plan-icon--${plan.id}`}
                                style={{
                                  width: 72,
                                  height: 72,
                                  flexShrink: 0,
                                }}
                              />

                              <div className="flex flex-col gap-0.5">
                                {/* Plan name & Journey label */}
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className={`text-[10px] font-extrabold tracking-[0.16em] uppercase ${tc.textAccent}`}
                                  >
                                    {plan.name}
                                  </span>
                                  <span className="text-muted-foreground/60 text-[10px] font-semibold">
                                    · {activeExplorerCard?.code || activeVisaCategory.id}
                                  </span>
                                </div>

                                {/* Monthly price */}
                                <div className="flex items-baseline gap-1">
                                  <span className="text-[34px] leading-none font-bold tracking-tight">
                                    ${planDisplayPrice(plan)}
                                  </span>

                                  <span className="text-muted-foreground text-[12px]">/mo</span>
                                </div>

                                {/* Annual price & 12-month upgrade breakdown */}
                                <div className="text-muted-foreground text-[11px]">
                                  {upgradeDiff ? (
                                    <div className="flex flex-col gap-0.5">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="font-bold text-emerald-700 dark:text-emerald-400">
                                          ${upgradeDiff.totalNewCommitment} total over 12 months
                                        </span>
                                        <span className="text-muted-foreground/60 line-through">
                                          ${plan.annualPrice}
                                        </span>
                                      </div>
                                      {/* <div className="text-[10.5px] text-muted-foreground font-medium">
                                        ${upgradeDiff.targetPlanAnnual} new plan − ${upgradeDiff.paidSoFarAmount} paid till now
                                      </div> */}
                                    </div>
                                  ) : isCurrentPlan ? (
                                    <span className="font-medium text-emerald-700 dark:text-emerald-400">
                                      ${plan.annualPrice}
                                    </span>
                                  ) : (
                                    <>
                                      ${plan.annualPrice * candidateMultiplier} for 12 months
                                      {!isUpgradingCandidate &&
                                        isMultiCandidate &&
                                        candidateCount > 1 && (
                                          <div>
                                            ${plan.annualPrice} per{" "}
                                            {candidateTerm.singular.toLowerCase()} x{" "}
                                            {candidateCount} {candidateTerm.plural.toLowerCase()}
                                          </div>
                                        )}
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Tagline */}
                            <p className="text-muted-foreground mb-4 text-[13px] leading-[1.5]">
                              {plan.tagline}
                            </p>

                            {/* Key Features */}
                            <ul className="m-0 flex-1 list-none space-y-2 p-0">
                              {plan.bullets.slice(0, 5).map((item, idx) => (
                                <li key={idx} className="flex items-center gap-2 text-[13px]">
                                  <IconCheck className={`h-4 w-4 flex-shrink-0 ${tc.checkCol}`} />

                                  <span className="truncate">{item}</span>
                                </li>
                              ))}
                            </ul>

                            {/* More Features */}
                            {plan.bullets.length > 5 && (
                              <button
                                type="button"
                                className={`mt-3 flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-left text-[12px] font-semibold ${tc.textAccent}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setComparePlansOpen(true);
                                }}
                              >
                                Click here to see what else is included
                                <IcoChevron className="h-3.5 w-3.5 -rotate-90" />
                              </button>
                            )}

                            {/* CTA */}
                            <button
                              type="button"
                              disabled={isDowngrade || !!isCurrentPlan}
                              className={`mt-4 w-full rounded-full px-4 py-[10px] text-[13.5px] font-semibold transition-all duration-150 ${
                                isDowngrade || isCurrentPlan
                                  ? "bg-muted text-muted-foreground border-border cursor-not-allowed border opacity-60"
                                  : `cursor-pointer ${isSelected ? tc.btn : `${tc.btnOut} border`}`
                              }`}
                              onClick={(e) => {
                                e.stopPropagation();

                                if (isDowngrade || isCurrentPlan) {
                                  return;
                                }

                                if (!visa) {
                                  showToast("Please select a visa category first.", "error");

                                  return;
                                }

                                if (isIr5 && totalEffectiveParents > 2 && !isEligibilityConfirmed) {
                                  showToast(
                                    "Please confirm legal eligibility for all beneficiary parents before proceeding.",
                                    "error"
                                  );
                                  const el = document.getElementById(
                                    "parent-eligibility-disclaimer"
                                  );
                                  if (el) {
                                    el.scrollIntoView({ behavior: "smooth", block: "center" });
                                  }
                                  return;
                                }

                                setSelectedPlan(plan.id);
                                setPurchaseStep("review");

                                window.scrollTo({
                                  top: 0,
                                  behavior: "smooth",
                                });
                              }}
                            >
                              {isCurrentPlan
                                ? "Your Current Plan"
                                : isViewOnly
                                  ? "Included in Executive"
                                  : isDowngrade
                                  ? "Not Available"
                                  : isUpgrade
                                    ? isSelected
                                      ? `Continue to Upgrade ($${upgradeDiff?.diffMonthly}/mo) →`
                                      : `Upgrade for $${upgradeDiff?.diffMonthly}/mo →`
                                    : isSelected
                                      ? `Continue with ${plan.name} (${activeExplorerCard?.code || activeVisaCategory.id}) →`
                                      : plan.cta}
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  );
                })()}

                {/* ═══════════════════════════════════════════════════════════════
            FREE PLAN STRIP
            ═══════════════════════════════════════════════════════════════ */}
                {!isViewOnly && (
                <div className="bg-muted/30 border-border mt-4 flex flex-col items-start justify-between gap-3 rounded-[18px] border px-5 py-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="m-0 text-[14px] font-semibold">
                      Not ready to commit? Start with a free preview.
                    </p>

                    <p className="text-muted-foreground m-0 mt-0.5 text-[13px]">
                      Preview the roadmap structure, access public tools, no payment required.
                    </p>
                  </div>

                  <Link href={userId ? "/" : "/signup"} className="shrink-0">
                    <button type="button" className={secBtn}>
                      Get Started Free
                    </button>
                  </Link>
                </div>
                )}

                {/* ═══════════════════════════════════════════════════════════════
            HELP ME CHOOSE
            ═══════════════════════════════════════════════════════════════ */}
                {!isViewOnly && (
                <div className="mt-10">
                  <h3 className="m-0 mb-1 text-[17px] font-bold">Help me choose</h3>

                  <p className="text-muted-foreground mb-4 text-[13.5px]">
                    Pick the description that matches you.
                  </p>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    {HELPER_DATA.map((card, idx) => {
                      const tc = TIER[card.plan as TierKey];

                      const isActive = selectedPlan === card.plan;

                      return (
                        <button
                          key={idx}
                          type="button"
                          className={`cursor-pointer rounded-[18px] border p-5 text-left transition-all ${
                            isActive
                              ? `${tc.cardBg} ${tc.selBorder} ${tc.ring}`
                              : "bg-card border-border hover:bg-muted/20"
                          }`}
                          onClick={() => {
                            setSelectedPlan(card.plan);
                          }}
                        >
                          <strong className="mb-2 block text-[14.5px]">{card.title}</strong>

                          <p className="text-muted-foreground m-0 mb-3 text-[13px] leading-[1.55]">
                            {card.copy}
                          </p>

                          <span className={`text-[12px] font-bold ${tc.textAccent}`}>
                            → Use {activePlans.find((p) => p.id === card.plan)?.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                )}

                {/* ═══════════════════════════════════════════════════════════════
            FAQs — FULL WIDTH
            ═══════════════════════════════════════════════════════════════ */}
                <div className="mt-10">
                  <h2 className="m-0 mb-1 text-[22px] font-bold">Common questions</h2>

                  <p className="text-muted-foreground mb-4 text-[13.5px]">
                    Everything you need to know before purchasing.
                  </p>

                  <div className="bg-card border-border overflow-hidden rounded-[20px] border">
                    {FAQS.map(([q, a], idx) => (
                      <div
                        key={idx}
                        className={`border-border border-t first:border-0 ${
                          openFaqIndex === idx ? "bg-muted/20" : ""
                        }`}
                      >
                        <button
                          type="button"
                          className="hover:bg-muted/25 flex w-full cursor-pointer items-center justify-between gap-4 border-0 bg-transparent p-[16px_22px] text-left transition-colors"
                          onClick={() => setOpenFaqIndex(openFaqIndex === idx ? -1 : idx)}
                        >
                          <span className="text-[14px] font-semibold">{q}</span>

                          <span className="text-muted-foreground shrink-0 text-xl leading-none font-normal">
                            {openFaqIndex === idx ? "−" : "+"}
                          </span>
                        </button>

                        {openFaqIndex === idx && (
                          <div className="text-muted-foreground px-[22px] pb-4 text-[13.5px] leading-[1.65]">
                            {a}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* ═══════════════════════════════════════════════════════════════
            CTA BANNER — FULL WIDTH
            ═══════════════════════════════════════════════════════════════ */}
                <div className="bg-primary mt-8 flex flex-col justify-between gap-4 rounded-[22px] p-7 text-white md:flex-row md:items-center">
                  <div>
                    <h2 className="m-[0_0_6px] text-[22px] font-bold tracking-tight">
                      Start with the level that fits you.
                    </h2>

                    <p className="m-0 text-[14px] text-white/80">
                      Pick a plan, then add only the extras that apply to your case.
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-3">
                    <button
                      type="button"
                      className="text-primary cursor-pointer rounded-full bg-surface-raised px-5 py-[9px] text-[13.5px] font-semibold transition-colors hover:bg-surface-raised/90"
                      onClick={() =>
                        window.scrollTo({
                          top: 0,
                          behavior: "smooth",
                        })
                      }
                    >
                      Review Plans
                    </button>

                    <Link href="/#contact">
                      <button
                        type="button"
                        className="cursor-pointer rounded-full border border-white/30 px-5 py-[9px] text-[13.5px] font-semibold text-white transition-colors hover:bg-surface-raised/10"
                      >
                        Talk to Support
                      </button>
                    </Link>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          JOURNEY PLANS — ORDER REVIEW STEP
          ═══════════════════════════════════════════════════════════════════════ */}
      {mode === "plans" && purchaseStep === "review" && !isViewOnly && (
        <div className="animate-in fade-in duration-300">
          <div className={`${W} pt-6`}>
            {/* Back button + visa selector */}
            <div className="mb-6 flex items-center justify-between gap-3">
              <button
                className="text-muted-foreground hover:text-foreground inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-[13.5px] font-medium transition-colors"
                onClick={() => {
                  setPurchaseStep("browse");
                  window.scrollTo({ top: 0 });
                }}
              >
                <ArrowLeft className="h-4 w-4" />
                Back to plans
              </button>
            </div>

            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_320px]">
              {/* Left: add-ons */}
              <div>
                {/* Selected plan summary */}
                {(() => {
                  const tc = TIER[currentPlanData.id as TierKey];
                  if (!tc) return null;
                  return (
                    <div className={`${tc.cardBg} border ${tc.selBorder} mb-8 rounded-[22px] p-5`}>
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="mb-1.5 flex flex-wrap items-center gap-2">
                            <span
                              className={`text-[11px] font-extrabold tracking-widest uppercase ${tc.textAccent}`}
                            >
                              Selected Plan
                            </span>
                            {/* <span className="text-muted-foreground/40 text-xs">·</span>
                            <span className="inline-flex items-center gap-1 rounded-full border border-teal-300/80 bg-teal-100/70 px-2 py-0.5 text-[10.5px] font-bold text-teal-900 uppercase dark:border-teal-800 dark:bg-teal-950/70 dark:text-teal-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-teal-600 dark:bg-teal-400" />
                              {activeExplorerCard?.code || activeVisaCategory.id} Journey
                            </span> */}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[20px] font-bold">{currentPlanData.name}</span>
                            {/* {isUpgradingIr5 && activeUpgradeCandidate ? (
                              <span className="rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                Upgrading: 
                                 {getCandidateDisplayName(activeUpgradeCandidate)} 
                              </span>
                            ) : isIr5 && parentCount > 1 ? (
                              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                                {parentCount} Parents
                              </span>
                            ) : null} */}
                          </div>
                          <p className="text-muted-foreground m-0 mt-0.5 text-[13px]">
                            {currentPlanData.tagline}
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="text-[32px] leading-none font-bold tracking-tight">
                            ${planDisplayPrice(currentPlanData)}
                          </div>
                          <div className="text-muted-foreground text-[12px]">
                            {currentPlanUpgradeDiff ? (
                              <div className="flex flex-col items-end gap-0.5">
                                <div>
                                  /mo ·{" "}
                                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                    ${currentPlanUpgradeDiff.totalNewCommitment} total (12 mos)
                                  </span>
                                  <span className="text-muted-foreground/60 ml-1.5 line-through">
                                    ${currentPlanData.annualPrice}
                                  </span>
                                </div>
                                <div className="text-muted-foreground text-[10.5px]">
                                  ${currentPlanUpgradeDiff.targetPlanAnnual} new plan − $
                                  {currentPlanUpgradeDiff.paidSoFarAmount} paid till now
                                </div>
                              </div>
                            ) : (
                              <>
                                a month · ${currentPlanData.annualPrice * candidateMultiplier} for
                                12 months
                                {!isUpgradingCandidate &&
                                  isMultiCandidate &&
                                  candidateCount > 1 && (
                                    <div>
                                      ${currentPlanData.annualPrice} per{" "}
                                      {candidateTerm.singular.toLowerCase()} x {candidateCount}{" "}
                                      {candidateTerm.plural.toLowerCase()}
                                    </div>
                                  )}
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* If > 2 total parents, show eligibility reminder in the plan card */}
                      {/* {isIr5 && totalEffectiveParents > 2 && (
                        <div className="border-border/80 bg-background/60 mt-4 rounded-xl border p-3 text-[12.5px]">
                          <label className="flex cursor-pointer items-start gap-2.5 select-none">
                            <input
                              type="checkbox"
                              checked={isEligibilityConfirmed}
                              onChange={(e) => setIsEligibilityConfirmed(e.target.checked)}
                              className="border-border mt-0.5 h-4 w-4 rounded text-primary focus:ring-primary"
                            />
                            <div>
                              <span className="text-foreground font-semibold">
                                Stepparent / Adoptive Parent Eligibility Confirmed
                              </span>
                              <p className="text-muted-foreground mt-0.5 text-[11.5px]">
                                Stepparents married before petitioner turned 18; adoptions finalized
                                before 16.
                              </p>
                            </div>
                          </label>
                        </div>
                      )} */}

                      {/* <div className="border-border/60 mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                        <button
                          className={`text-[12.5px] font-medium ${tc.textAccent} cursor-pointer border-0 bg-transparent p-0 hover:underline`}
                          onClick={() => setPurchaseStep("browse")}
                        >
                          ← Change plan {isIr5 ? "or parent count" : ""}
                        </button>
                        <button
                          className="text-muted-foreground hover:text-foreground cursor-pointer border-0 bg-transparent p-0 text-[12.5px] font-medium hover:underline"
                          onClick={() => {
                            setIsChangingJourney(true);
                            setPurchaseStep("browse");
                            window.scrollTo({ top: 0 });
                          }}
                        >
                          Change journey ({activeExplorerCard?.code || activeVisaCategory.id}) →
                        </button>
                      </div> */}
                    </div>
                  );
                })()}

                {/* Single resources are paid with credits on their own pages. */}
                <div className="border-border bg-muted/30 rounded-[18px] border border-dashed p-5">
                  <div className={eyebrow}>Need just one thing?</div>
                  <h2 className="m-0 mb-1 text-[18px] font-bold">
                    Single tools, guides and services
                  </h2>
                  <p className="text-muted-foreground mb-4 text-[13.5px]">
                    You can also buy these one at a time, without a journey plan. Tools and guides
                    unlock once with Rahvana credits, and services are paid with credits each time
                    you book one ($1 = 1 credit).
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { href: "/resources?tab=toolbox", label: "Browse tools" },
                      { href: "/resources?tab=guides", label: "Browse guides" },
                      { href: "/resources?tab=services", label: "Browse services" },
                    ].map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        className="text-primary border-primary/30 hover:bg-primary/5 rounded-full border px-4 py-1.5 text-[12.5px] font-semibold transition-colors"
                      >
                        {link.label}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: sticky order summary */}
              <aside className="bg-card border-border rounded-[22px] border p-5 shadow-md lg:sticky lg:top-[88px]">
                {summaryHeader(
                  reviewItemCount,
                  currentPlanUpgradeDiff ? (
                    <>
                      You pay ${planDisplayPrice(currentPlanData)} a month for the next 12 months,
                      starting today. We take the new plan&apos;s 12-month price and subtract what
                      you already paid. This plan replaces your current{" "}
                      <span className="capitalize">{selectedJourneyTier}</span> plan.
                    </>
                  ) : (
                    <>
                      You pay $
                      {currentPlanData.id !== "free" ? planDisplayPrice(currentPlanData) : 0} a
                      month for 12 months
                      {isMultiCandidate && candidateCount > 1
                        ? `, covering all ${candidateCount} ${candidateTerm.plural.toLowerCase()}`
                        : ""}
                      . Government fees are not included.
                    </>
                  )
                )}

                <div className="border-border flex justify-between gap-3 border-b border-dashed py-2.5 text-[13px]">
                  <span className="text-muted-foreground">Visa</span>
                  <strong className="text-[12.5px]">{activeVisaCategory.label}</strong>
                </div>

                {isUpgradingCandidate && activeUpgradeCandidate ? (
                  <div className="border-border flex justify-between gap-3 border-b border-dashed py-2.5 text-[13px]">
                    <span className="text-muted-foreground">Upgrading Target</span>
                    <strong className="text-[12.5px] text-emerald-700 dark:text-emerald-400">
                      {getCandidateDisplayName(activeUpgradeCandidate)}
                    </strong>
                  </div>
                ) : isMultiCandidate ? (
                  <div className="border-border flex justify-between gap-3 border-b border-dashed py-2.5 text-[13px]">
                    <span className="text-muted-foreground">Beneficiaries</span>
                    <strong className="text-[12.5px]">
                      {candidateCount}{" "}
                      {candidateCount === 1 ? candidateTerm.singular : candidateTerm.plural}
                    </strong>
                  </div>
                ) : null}

                {currentPlanData.id !== "free" && (
                  <div className="border-border flex justify-between gap-3 border-b border-dashed py-2.5 text-[13px]">
                    <span className="text-muted-foreground">
                      {currentPlanUpgradeDiff ? "Upgrade Plan" : "Plan"}
                    </span>
                    <div className="text-right">
                      <strong
                        className={`block ${TIER[currentPlanData.id as TierKey]?.textAccent ?? ""}`}
                      >
                        {currentPlanData.name}
                      </strong>
                      <span className="text-muted-foreground text-[11px]">
                        ${planDisplayPrice(currentPlanData)} a month
                        {!currentPlanUpgradeDiff && isMultiCandidate && candidateCount > 1 && (
                          <span>
                            {" "}
                            for {candidateCount} {candidateTerm.plural.toLowerCase()}
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                )}

                {/* Simplified 12-month upgrade breakdown */}
                {currentPlanUpgradeDiff && (
                  <div className="border-border space-y-1.5 border-b border-dashed py-2.5 text-[12px]">
                    <div className="text-muted-foreground flex justify-between">
                      <span>{currentPlanData.name} Yearly Total</span>
                      <span className="text-foreground font-medium">
                        ${currentPlanUpgradeDiff.targetPlanAnnual}
                      </span>
                    </div>
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                      <span>
                        Already paid ({currentPlanUpgradeDiff.monthsElapsed}{" "}
                        {currentPlanUpgradeDiff.monthsElapsed === 1 ? "month" : "months"} on{" "}
                        <span className="capitalize">{selectedJourneyTier}</span>)
                      </span>
                      <span className="font-medium">
                        -${currentPlanUpgradeDiff.paidSoFarAmount}
                      </span>
                    </div>
                    <div className="border-border/40 text-foreground flex justify-between border-t pt-1 font-semibold">
                      <span>New 12-Month Total</span>
                      <span>${currentPlanUpgradeDiff.totalNewCommitment}</span>
                    </div>
                  </div>
                )}

                {/* {isIr5 && totalEffectiveParents > 2 && (
                  <div className="border-border border-b border-dashed py-2.5">
                    <label className="flex cursor-pointer items-center gap-2 text-[12px] select-none">
                      <input
                        type="checkbox"
                        checked={isEligibilityConfirmed}
                        onChange={(e) => setIsEligibilityConfirmed(e.target.checked)}
                        className="border-border h-3.5 w-3.5 shrink-0 rounded text-primary focus:ring-primary"
                      />
                      <span
                        className={
                          isEligibilityConfirmed
                            ? "font-medium text-emerald-600 dark:text-emerald-400"
                            : "font-medium text-amber-600 dark:text-amber-400"
                        }
                      >
                        {isEligibilityConfirmed
                          ? "✓ Eligibility verified"
                          : "Verify parent eligibility to proceed"}
                      </span>
                    </label>
                  </div>
                )} */}

                <div className="border-border mt-4 flex items-end justify-between border-t pt-4">
                  <div className="flex flex-col">
                    <span className="text-muted-foreground text-[12px]">Total commitment</span>
                    {currentPlanUpgradeDiff && (
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        Fresh 12-month schedule
                      </span>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="text-primary text-[28px] leading-none font-bold tracking-tight">
                      ${summaryTotal}
                    </span>
                    {currentPlanUpgradeDiff && (
                      <div className="text-muted-foreground mt-0.5 text-[11px]">
                        (${planDisplayPrice(currentPlanData)}/mo × 12 mos)
                      </div>
                    )}
                  </div>
                </div>

                <p className="text-muted-foreground bg-muted/40 border-border mt-3 mb-4 rounded-[12px] border border-dashed p-3 text-[11px] leading-relaxed">
                  {currentPlanUpgradeDiff ? (
                    <>
                      Starting today, your plan resets to a fresh 12-month schedule at{" "}
                      <strong className="text-foreground">
                        ${planDisplayPrice(currentPlanData)}/mo
                      </strong>
                      . Total commitment is{" "}
                      <strong className="text-foreground">
                        ${currentPlanUpgradeDiff.totalNewCommitment}
                      </strong>{" "}
                      (${currentPlanUpgradeDiff.targetPlanAnnual} new plan yearly − $
                      {currentPlanUpgradeDiff.paidSoFarAmount} paid till now). Replaces your current{" "}
                      <strong className="capitalize">{selectedJourneyTier}</strong> plan.
                    </>
                  ) : (
                    <>
                      Billed monthly at $
                      {currentPlanData.id !== "free" ? planDisplayPrice(currentPlanData) : 0}
                      /mo. Government fees excluded.
                    </>
                  )}
                </p>

                {checkoutBtn}
              </aside>
            </div>

            {/* Spacer so the last content clears the mobile sticky bar */}
            <div className="h-24 lg:hidden" aria-hidden="true" />
          </div>

          {reviewItemCount > 0 && mobileSummaryBar(reviewItemCount, summaryTotal)}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          INDIVIDUAL RESOURCES MODE — Tools / Services / Guides tabs
          ═══════════════════════════════════════════════════════════════════════ */}
      {SHOW_INDIVIDUAL_RESOURCE_TABS && mode !== "plans" && (
        <div className="animate-in fade-in duration-300">
          <section className={`${W} pt-7 pb-5`}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className={eyebrow}>{RESOURCE_TABS[mode].label}</div>
                <h1 className="m-0 text-[clamp(24px,3.5vw,42px)] leading-[1.1] font-bold tracking-tight">
                  {RESOURCE_TABS[mode].heading}
                </h1>
                <p className="text-muted-foreground mt-2 max-w-[520px] text-[14.5px]">
                  {RESOURCE_TABS[mode].blurb}
                </p>
              </div>
            </div>
          </section>

          <div className={`${W}`}>
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_284px]">
              <div>
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
                  {resourcesForMode.map((addon) => (
                    <ResourceToolCard key={addon.id} addon={addon} />
                  ))}
                </div>

                <div className="mt-6 text-center">
                  <button
                    className="text-primary inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-[13.5px] font-semibold"
                    onClick={() => setMode("plans")}
                  >
                    <ArrowLeft className="h-4 w-4" />
                    View full journey plans
                  </button>
                </div>
              </div>

              {/* How standalone resources are paid */}
              <aside className="bg-card border-border rounded-[22px] border p-5 shadow-md lg:sticky lg:top-[88px]">
                <div className="border-border mb-3 flex items-center gap-2.5 border-b pb-3">
                  <RahvanaCoin size={20} />
                  <span className="text-muted-foreground text-[11px] font-bold tracking-widest uppercase">
                    Paid with credits
                  </span>
                </div>
                <p className="text-muted-foreground mb-4 text-[12.5px] leading-relaxed">
                  {mode === "services"
                    ? "Each service request is paid from your Rahvana wallet when you book it."
                    : "Open any item to preview it, then unlock it once from your Rahvana wallet. It stays unlocked for your account."}{" "}
                  $1 buys 1 credit, and credits never expire.
                </p>
                {userId ? (
                  <button
                    type="button"
                    onClick={() => openTopup({ returnUrl: `/pricing?mode=${mode}` })}
                    className="bg-primary hover:bg-primary/90 w-full cursor-pointer rounded-full px-5 py-[11px] text-center text-[14px] font-semibold text-white"
                  >
                    Top up credits
                  </button>
                ) : (
                  <Link
                    href={`/login?redirect=${encodeURIComponent(`/pricing?mode=${mode}`)}`}
                    className="bg-primary hover:bg-primary/90 block w-full rounded-full px-5 py-[11px] text-center text-[14px] font-semibold text-white"
                  >
                    Sign in to top up
                  </Link>
                )}
                <p className="text-muted-foreground mt-3 text-center text-[11px]">
                  Journey plans include these inside your journey.
                </p>
              </aside>
            </div>
          </div>
        </div>
      )}

      {/* ── Compare Modal ─────────────────────────────────────────────────────── */}
      <CompareModal
        isOpen={comparePlansOpen}
        onClose={() => setComparePlansOpen(false)}
        activePlans={activePlans}
        planDisplayPrice={planDisplayPrice}
        onSelectPlan={(id) => {
          setSelectedPlan(id);
          setMode("plans");
          setPurchaseStep("browse");
        }}
      />
    </div>
  );
}

/* ===========================================================================
   SUSPENSE WRAPPER
   =========================================================================== */
export default function PricingSection() {
  return (
    <Suspense
      fallback={
        <div className="bg-background flex min-h-screen flex-col items-center justify-center p-6 text-center">
          <div className="border-primary mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-t-transparent" />
          <h2 className="mb-2 text-xl font-bold">Loading Pricing...</h2>
          <p className="text-muted-foreground">Preparing your plan options.</p>
        </div>
      }
    >
      <PricingContent />
    </Suspense>
  );
}
