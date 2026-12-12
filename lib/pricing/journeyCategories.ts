/**
 * lib/pricing/journeyCategories.ts
 *
 * One registry for every journey category that can be bought as a plan. The pricing page,
 * checkout and the Stripe plan helpers all read it, so adding a category to sale is one
 * entry here (plus its plans in app/(main)/pricing/data/pricing.ts), never a new
 * `includes("5")`-style check somewhere else.
 *
 * Pure and client-safe: no Stripe, no Supabase. The plan PRICES live with the plan copy in
 * app/(main)/pricing/data/pricing.ts.
 */

import { F4_SALES_ENABLED, IR2_ENABLED } from "@/lib/feature-flags";
import { getBaseVisaCategory } from "@/lib/candidate/visaCategory";

/**
 * Journey a plan belongs to. A customer can hold one live plan PER journey (IR-1, IR-2,
 * IR-5 and F-4 are bought separately), so ownership checks and upgrade cleanup compare
 * within the same journey only.
 */
export type PlanJourneyType = "IR1" | "IR2" | "IR5" | "F4";

const PLAN_JOURNEY_TYPE_BY_BASE: Record<string, PlanJourneyType> = {
  "IR-1": "IR1",
  "CR-1": "IR1",
  "IR-2": "IR2",
  "CR-2": "IR2",
  "IR-5": "IR5",
  "F-4": "F4",
};

/**
 * Plan journey of a `visa_category` / journey key, resolved from its base category (not a
 * substring), so "IR-2 / CR-2" and "F-4" are never filed under IR-1. After the table, the
 * legacy `includes("5")` rule still applies, so every value that mapped to IR5 or IR1 before
 * keeps that mapping (F-2A, K-1 and other unsold categories stay IR1).
 */
export function planJourneyTypeFor(visaCategory: string): PlanJourneyType {
  const mapped = PLAN_JOURNEY_TYPE_BY_BASE[getBaseVisaCategory(visaCategory)];
  if (mapped) return mapped;
  if (String(visaCategory).toLowerCase().includes("5")) return "IR5";
  return "IR1";
}

/** Wording for the beneficiary step of a multi-candidate category on /pricing. */
export interface CandidateTerminology {
  singular: string;
  plural: string;
  addAction: string;
  headerTitle: string;
  addHeaderTitle: string;
  questionText: string;
  addDescription: string;
  roadmapNote: string;
}

export const DEFAULT_CANDIDATE_TERMINOLOGY: CandidateTerminology = {
  singular: "Beneficiary",
  plural: "Beneficiaries",
  addAction: "Add Another Beneficiary",
  headerTitle: "Beneficiary Selection",
  addHeaderTitle: "Add Additional Beneficiary",
  questionText: "How many beneficiaries are you petitioning for?",
  addDescription: "Choose how many beneficiaries and select their plan below.",
  roadmapNote:
    "Each beneficiary receives their own dedicated journey roadmap, document checklist, and secure vault under your account.",
};

export interface JourneySaleCategory {
  /** Pricing / explorer card code, also sent to checkout as `visaCategory`. */
  id: string;
  journeyType: PlanJourneyType;
  /** Shown as buyable on /pricing and accepted by checkout. */
  onSale: boolean;
  /** Prices are placeholders until the business decides them. */
  pricePending: boolean;
  /** Beneficiary step wording; only for multi-candidate categories. */
  candidateTerms?: CandidateTerminology;
}

export const JOURNEY_SALE_CATEGORIES: readonly JourneySaleCategory[] = [
  { id: "IR-1 / CR-1", journeyType: "IR1", onSale: true, pricePending: false },
  {
    id: "IR-5",
    journeyType: "IR5",
    onSale: true,
    pricePending: false,
    candidateTerms: {
      singular: "Parent",
      plural: "Parents",
      addAction: "Add Another Parent",
      headerTitle: "Beneficiary Parents Selection",
      addHeaderTitle: "Add Additional Beneficiary Parent",
      questionText:
        "How many parents are you petitioning for? Select biological, step, or adoptive parents.",
      addDescription:
        "You are adding another parent beneficiary to your IR-5 petition. Choose how many additional parents and select their plan below.",
      roadmapNote:
        "Each parent receives their own dedicated journey roadmap, document checklist, and secure vault under your account.",
    },
  },
  {
    id: "IR-2 / CR-2",
    journeyType: "IR2",
    onSale: IR2_ENABLED,
    pricePending: false,
    candidateTerms: {
      singular: "Child",
      plural: "Children",
      addAction: "Add Another Child",
      headerTitle: "Beneficiary Children Selection",
      addHeaderTitle: "Add Additional Beneficiary Child",
      questionText:
        "How many children are you petitioning for? Select biological, step, or adopted unmarried children under 21.",
      addDescription:
        "You are adding another child beneficiary to your IR-2 / CR-2 petition. Choose how many additional children and select their plan below.",
      roadmapNote:
        "Each child receives their own dedicated journey roadmap, document checklist, and secure vault under your account.",
    },
  },
  {
    id: "F-4",
    journeyType: "F4",
    onSale: F4_SALES_ENABLED,
    // TODO(pricing): F-4 prices are not decided yet. Flip this once F4_PLAN_PRICES is final.
    pricePending: true,
    candidateTerms: {
      singular: "Sibling",
      plural: "Siblings",
      addAction: "Add Another Sibling",
      headerTitle: "Beneficiary Siblings Selection",
      addHeaderTitle: "Add Additional Beneficiary Sibling",
      questionText:
        "How many brothers or sisters are you petitioning for? Each sibling needs their own I-130 petition.",
      addDescription:
        "You are adding another brother or sister to your F-4 petitions. Choose how many additional siblings and select their plan below.",
      roadmapNote:
        "Each sibling receives their own dedicated journey roadmap, document checklist, and secure vault under your account. Their spouse and children are handled inside that sibling's journey.",
    },
  },
];

/** Registry entry for any spelling of a category ("F-4", "f4_candidate2", "CR-2" ...). */
export function findJourneySaleCategory(
  visaCategory?: string | null
): JourneySaleCategory | undefined {
  if (!visaCategory) return undefined;
  const exact = JOURNEY_SALE_CATEGORIES.find((c) => c.id === visaCategory);
  if (exact) return exact;
  const journeyType = planJourneyTypeFor(visaCategory);
  return JOURNEY_SALE_CATEGORIES.find((c) => c.journeyType === journeyType);
}

/**
 * Whether checkout may sell a plan for this category. Every spelling resolves to a plan
 * journey (unsold legacy values such as F-2A resolve to IR-1, as before), so this only ever
 * refuses a category whose sale switch is off.
 */
export function isJourneyCategoryOnSale(visaCategory?: string | null): boolean {
  return findJourneySaleCategory(visaCategory)?.onSale ?? true;
}

export function isJourneyPricePending(visaCategory?: string | null): boolean {
  return findJourneySaleCategory(visaCategory)?.pricePending ?? false;
}

/** Pricing ids selectable on /pricing, in display order. */
export const ON_SALE_VISA_IDS: readonly string[] = JOURNEY_SALE_CATEGORIES.filter(
  (c) => c.onSale
).map((c) => c.id);

export function getCandidateTerminology(visaCategory?: string | null): CandidateTerminology {
  return findJourneySaleCategory(visaCategory)?.candidateTerms ?? DEFAULT_CANDIDATE_TERMINOLOGY;
}
