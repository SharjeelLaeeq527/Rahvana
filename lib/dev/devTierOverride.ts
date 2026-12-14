import { cookies } from "next/headers";
import { TIER_ORDER, type PlanTier } from "@/lib/entitlements/config";

/**
 * Server half of the dev "preview as tier" toggle (PlanTierDevToggle).
 *
 * The toggle writes the picked tier to the `rahvana_dev_tier` cookie. Server tier
 * checks pass the journey's (or account's) REAL tier through `applyDevTierOverride`,
 * which swaps in the cookie tier ONLY when the bypass is enabled. Nothing is ever
 * written to the database: `journeys.subscription_tier` / `user_profiles.subscription_tier`
 * stay as they are, and Stripe, provisioning and reconcile never read this.
 *
 * Enabled only when NEXT_PUBLIC_ENVIRONMENT === "development" (local + staging), the
 * same switch as the frontend toggle (DEV_TIER_TOGGLE_ENABLED). Production must keep
 * NEXT_PUBLIC_ENVIRONMENT=production, or this opens every plan to anyone with the cookie.
 * Callers must already have authenticated the user and verified journey ownership;
 * the override only changes WHICH tier is checked, never WHO may act on WHAT.
 */
export const DEV_TIER_COOKIE = "rahvana_dev_tier";

export function isDevTierBypassEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENVIRONMENT === "development";
}

/** Parses a cookie value into a tier; anything else is null. */
export function parseDevTier(value: unknown): PlanTier | null {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  return (TIER_ORDER as string[]).includes(v) ? (v as PlanTier) : null;
}

/** The dev override tier for this request, or null (always null when the bypass is off). */
export async function getDevTierOverride(): Promise<PlanTier | null> {
  if (!isDevTierBypassEnabled()) return null;
  try {
    const store = await cookies();
    return parseDevTier(store.get(DEV_TIER_COOKIE)?.value);
  } catch {
    // Outside a request scope (scripts, tests): no override.
    return null;
  }
}

/**
 * The tier a server entitlement check should use: the dev override when the bypass
 * is on and the cookie holds a valid tier, else `realTier` unchanged.
 */
export async function applyDevTierOverride(realTier: PlanTier): Promise<PlanTier> {
  const override = await getDevTierOverride();
  if (!override || override === realTier) return realTier;
  console.warn(`[dev-tier-bypass] checking as "${override}" instead of real tier "${realTier}"`);
  return override;
}
