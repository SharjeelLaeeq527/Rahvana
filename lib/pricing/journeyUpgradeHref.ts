import { findJourneySaleCategory } from "./journeyCategories";

/**
 * /pricing link that upgrades the plan of one journey. The pricing page owns the
 * journey-aware checkout (category, candidate, proration), so in-journey upgrade
 * prompts hand off to it instead of starting a category-less checkout themselves.
 */
export function getJourneyUpgradeHref(
  journeyCategory: string | null | undefined,
  targetTier?: string | null
): string {
  const params = new URLSearchParams({ mode: "plans", action: "upgrade" });
  const visa = findJourneySaleCategory(journeyCategory)?.id;
  if (visa) params.set("visa", visa);
  if (targetTier) params.set("plan", targetTier);
  return `/pricing?${params.toString()}`;
}
