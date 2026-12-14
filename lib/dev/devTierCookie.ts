import { TIER_ORDER, type PlanTier } from "@/lib/entitlements/config";

/**
 * Format of the dev tier toggle cookie, shared by the client store
 * (lib/dev/journeyDevTier.ts) and the server check (lib/dev/devTierOverride.ts).
 *
 * The override is per JOURNEY ROW: `<journeyId>_<tier>` entries joined by ".",
 * e.g. `3f1c...-9a2b_premium.77de...-01aa_executive`. Only characters that are
 * valid in a cookie value without encoding. A journey with no entry uses its
 * real DB tier.
 */
export const DEV_TIER_COOKIE = "rahvana_dev_tier";

export type DevTierMap = Record<string, PlanTier>;

const JOURNEY_ID_RE = /^[0-9a-f-]{8,64}$/i;

export function parseDevTier(value: unknown): PlanTier | null {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  return (TIER_ORDER as string[]).includes(v) ? (v as PlanTier) : null;
}

export function isDevTierJourneyId(id: unknown): id is string {
  return typeof id === "string" && JOURNEY_ID_RE.test(id);
}

export function parseDevTierCookie(raw: string | null | undefined): DevTierMap {
  const map: DevTierMap = {};
  if (!raw) return map;
  for (const entry of raw.split(".")) {
    const sep = entry.lastIndexOf("_");
    if (sep <= 0) continue;
    const id = entry.slice(0, sep).toLowerCase();
    const tier = parseDevTier(entry.slice(sep + 1));
    if (isDevTierJourneyId(id) && tier) map[id] = tier;
  }
  return map;
}

export function serializeDevTierCookie(map: DevTierMap): string {
  return Object.entries(map)
    .filter(([id, tier]) => isDevTierJourneyId(id) && parseDevTier(tier))
    .map(([id, tier]) => `${id.toLowerCase()}_${tier}`)
    .join(".");
}

/** The override for one journey row, or null. */
export function devTierForJourney(map: DevTierMap, journeyId: string | null | undefined): PlanTier | null {
  if (!journeyId) return null;
  return map[journeyId.toLowerCase()] ?? null;
}
