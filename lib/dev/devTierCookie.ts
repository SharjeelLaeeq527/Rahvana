import { TIER_ORDER, type PlanTier } from "@/lib/entitlements/config";
import { canonicalJourneyKey } from "@/lib/candidate/candidateKeys";

/**
 * Format of the dev tier toggle cookie, shared by the client store
 * (lib/dev/journeyDevTier.ts) and the server check (lib/dev/devTierOverride.ts).
 *
 * The override is per JOURNEY, keyed by its canonical journey key (`canonicalJourneyKey`:
 * "ir1", "f4", "ir5_candidate2"), because a free journey has no DB row (its id is null)
 * but always has a key, and the key is unique per user. Entries are `<key>_<tier>`
 * joined by ".", e.g. `ir1_premium.ir5_candidate2_executive`; only characters valid in
 * a cookie value without encoding. A journey with no entry uses its real DB tier.
 */
export const DEV_TIER_COOKIE = "rahvana_dev_tier";

export type DevTierMap = Record<string, PlanTier>;

const JOURNEY_KEY_RE = /^[a-z0-9]{1,16}(_candidate\d{1,3})?$/;

export function parseDevTier(value: unknown): PlanTier | null {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  return (TIER_ORDER as string[]).includes(v) ? (v as PlanTier) : null;
}

/** Canonical key for any stored journey type ("IR5", "ir5-journey" -> "ir5"); "" when it does not parse. */
export function devTierJourneyKey(journeyType: string | null | undefined): string {
  const key = canonicalJourneyKey(journeyType);
  return JOURNEY_KEY_RE.test(key) ? key : "";
}

export function isDevTierJourneyKey(key: unknown): key is string {
  return typeof key === "string" && JOURNEY_KEY_RE.test(key);
}

export function parseDevTierCookie(raw: string | null | undefined): DevTierMap {
  const map: DevTierMap = {};
  if (!raw) return map;
  for (const entry of raw.split(".")) {
    const sep = entry.lastIndexOf("_");
    if (sep <= 0) continue;
    const key = entry.slice(0, sep).toLowerCase();
    const tier = parseDevTier(entry.slice(sep + 1));
    if (isDevTierJourneyKey(key) && tier) map[key] = tier;
  }
  return map;
}

export function serializeDevTierCookie(map: DevTierMap): string {
  return Object.entries(map)
    .filter(([key, tier]) => isDevTierJourneyKey(key) && parseDevTier(tier))
    .map(([key, tier]) => `${key}_${tier}`)
    .join(".");
}

/** The override for one journey (any stored journey_type form), or null. */
export function devTierForJourney(map: DevTierMap, journeyType: string | null | undefined): PlanTier | null {
  const key = devTierJourneyKey(journeyType);
  return key ? map[key] ?? null : null;
}
