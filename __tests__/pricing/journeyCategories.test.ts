/**
 * The journey sale registry (lib/pricing/journeyCategories.ts) and the plan data built from
 * it. Pins the F-4 placeholder setup so the pricing page, checkout and Stripe agree.
 */
import {
  JOURNEY_SALE_CATEGORIES,
  findJourneySaleCategory,
  getCandidateTerminology,
  isJourneyCategoryOnSale,
  isJourneyPricePending,
  planJourneyTypeFor,
  DEFAULT_CANDIDATE_TERMINOLOGY,
} from "@/lib/pricing/journeyCategories";
import {
  CR2Plans,
  DEFAULT_PLAN_PRICES,
  F4Plans,
  F4_PLAN_PRICES,
  defaultPlans,
  findVisaCategoryPricing,
  makeJourneyPlans,
} from "@/app/(main)/pricing/data/pricing";
import { isMultiCandidateCategory } from "@/lib/candidate/candidateSyncService";

describe("journey sale registry", () => {
  it("resolves every spelling of a category to its entry", () => {
    expect(findJourneySaleCategory("F-4")?.id).toBe("F-4");
    expect(findJourneySaleCategory("f4_candidate3")?.id).toBe("F-4");
    expect(findJourneySaleCategory("CR-2")?.id).toBe("IR-2 / CR-2");
    expect(findJourneySaleCategory("ir5")?.id).toBe("IR-5");
    expect(findJourneySaleCategory("IR-1")?.id).toBe("IR-1 / CR-1");
    expect(findJourneySaleCategory(null)).toBeUndefined();
  });

  it("keeps unsold legacy categories under IR-1, so checkout never refuses them", () => {
    expect(planJourneyTypeFor("F-2A")).toBe("IR1");
    expect(isJourneyCategoryOnSale("F-2A")).toBe(true);
    expect(isJourneyCategoryOnSale("IR-1 / CR-1")).toBe(true);
  });

  it("marks F-4 prices as placeholders", () => {
    expect(isJourneyPricePending("F-4")).toBe(true);
    expect(isJourneyPricePending("IR-1 / CR-1")).toBe(false);
  });

  it("gives every multi-candidate category its own beneficiary wording", () => {
    for (const c of JOURNEY_SALE_CATEGORIES) {
      if (isMultiCandidateCategory(c.id)) expect(c.candidateTerms).toBeDefined();
    }
    expect(getCandidateTerminology("F-4").plural).toBe("Siblings");
    expect(getCandidateTerminology("IR-5").plural).toBe("Parents");
    expect(getCandidateTerminology("IR-2 / CR-2").plural).toBe("Children");
    expect(getCandidateTerminology("IR-1 / CR-1")).toBe(DEFAULT_CANDIDATE_TERMINOLOGY);
  });

  it("has one entry per plan journey", () => {
    const types = JOURNEY_SALE_CATEGORIES.map((c) => c.journeyType);
    expect(new Set(types).size).toBe(types.length);
  });

  it("copy is plain ASCII", () => {
    for (const c of JOURNEY_SALE_CATEGORIES) {
      // eslint-disable-next-line no-control-regex
      expect(JSON.stringify(c.candidateTerms ?? {})).toMatch(/^[\x00-\x7F]*$/);
    }
  });
});

describe("plan data", () => {
  it("builds every category's plans from its price table", () => {
    const paid = (plans: typeof defaultPlans) => plans.filter((p) => p.id !== "free");
    for (const plan of paid(F4Plans)) {
      const prices = F4_PLAN_PRICES[plan.id as keyof typeof F4_PLAN_PRICES];
      expect(plan.annualPrice).toBe(prices.annual);
      expect(plan.price).toBe(prices.annual);
      expect(plan.monthlyPrice).toBe(prices.monthly);
    }
    expect(defaultPlans.map((p) => p.price)).toEqual([0, 349, 699, 1099]);
    expect(CR2Plans.map((p) => p.price)).toEqual([0, 349, 699, 1099]);
  });

  it("applies copy overrides without touching prices", () => {
    const plans = makeJourneyPlans(DEFAULT_PLAN_PRICES, { basic: { tagline: "x" } });
    expect(plans.find((p) => p.id === "basic")?.tagline).toBe("x");
    expect(plans.find((p) => p.id === "basic")?.price).toBe(349);
  });

  it("finds F-4 plans for any F-4 spelling (sales are on outside production)", () => {
    expect(findVisaCategoryPricing("F-4")?.plans).toBe(F4Plans);
    expect(findVisaCategoryPricing("f4_candidate2")?.plans).toBe(F4Plans);
    expect(findVisaCategoryPricing("IR-1")?.id).toBe("IR-1 / CR-1");
  });
});
