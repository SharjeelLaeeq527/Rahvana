import { cookies } from "next/headers";
import type { PlanTier } from "@/lib/entitlements/config";
import { DEV_TIER_COOKIE, devTierForJourney, parseDevTierCookie } from "@/lib/dev/devTierCookie";

/**
 * Server half of the per-journey dev "preview as tier" toggle (PlanTierDevToggle,
 * shown only inside a journey dashboard).
 *
 * The toggle stores `<journeyId>_<tier>` entries in the `rahvana_dev_tier` cookie
 * (lib/dev/devTierCookie.ts). Server checks pass a journey's REAL tier and its row id
 * through `applyDevTierOverride`, which swaps in the cookie tier ONLY for that same
 * journey row and only when the bypass is enabled. Account-level and standalone
 * checks never call this. Nothing is written: `journeys.subscription_tier`,
 * `user_profiles.subscription_tier` and Stripe stay as they are.
 *
 * Enabled only when NEXT_PUBLIC_ENVIRONMENT === "development" (local + staging), the
 * same switch as the frontend toggle (DEV_TIER_TOGGLE_ENABLED). Production must keep
 * NEXT_PUBLIC_ENVIRONMENT=production, or this opens journey plans to anyone with the cookie.
 * Callers must already have authenticated the user and verified journey ownership;
 * the override only changes WHICH tier is checked, never WHO may act on WHAT.
 */
export { DEV_TIER_COOKIE };

export function isDevTierBypassEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENVIRONMENT === "development";
}

/** The dev override tier for this journey row in this request, or null. */
export async function getDevTierOverride(journeyId: string | null | undefined): Promise<PlanTier | null> {
  if (!isDevTierBypassEnabled() || !journeyId) return null;
  try {
    const store = await cookies();
    return devTierForJourney(parseDevTierCookie(store.get(DEV_TIER_COOKIE)?.value), journeyId);
  } catch {
    // Outside a request scope (scripts, tests): no override.
    return null;
  }
}

/**
 * The tier a server check should use for this journey: the dev override when the
 * bypass is on and the cookie holds a tier for THIS journey row, else `realTier`.
 */
export async function applyDevTierOverride(
  realTier: PlanTier,
  journeyId: string | null | undefined
): Promise<PlanTier> {
  const override = await getDevTierOverride(journeyId);
  if (!override || override === realTier) return realTier;
  console.warn(
    `[dev-tier-bypass] journey ${journeyId}: checking as "${override}" instead of real tier "${realTier}"`
  );
  return override;
}
