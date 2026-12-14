"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { PlanTier } from "@/lib/entitlements/config";
import { DEV_TIER_TOGGLE_ENABLED } from "@/lib/feature-flags";
import {
  DEV_TIER_COOKIE,
  devTierForJourney,
  devTierJourneyKey,
  parseDevTierCookie,
  serializeDevTierCookie,
  type DevTierMap,
} from "@/lib/dev/devTierCookie";

/**
 * Client store for the per-journey dev tier override (local + staging only).
 *
 * The cookie itself is the store, so the frontend and the server
 * (lib/dev/devTierOverride.ts) always read the same value. It is a session cookie
 * (no max-age): it survives a reload of the dashboard, is removed for a journey when
 * the developer resets or leaves that dashboard (`useClearJourneyDevTierOnExit`),
 * and is gone when the browser closes.
 */
const listeners = new Set<() => void>();

function readMap(): DevTierMap {
  if (typeof document === "undefined") return {};
  const pair = document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${DEV_TIER_COOKIE}=`));
  return parseDevTierCookie(pair ? pair.slice(DEV_TIER_COOKIE.length + 1) : null);
}

function writeMap(map: DevTierMap) {
  if (typeof document === "undefined") return;
  const value = serializeDevTierCookie(map);
  document.cookie = value
    ? `${DEV_TIER_COOKIE}=${value}; path=/; SameSite=Lax`
    : `${DEV_TIER_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab may have changed the cookie.
  window.addEventListener("focus", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("focus", listener);
  };
}

/** Set (tier) or clear (null) the override for one journey (its journey key / journey_type). */
export function setJourneyDevTier(journeyKey: string | null | undefined, tier: PlanTier | null) {
  const key = devTierJourneyKey(journeyKey);
  if (!DEV_TIER_TOGGLE_ENABLED || !key) return;
  const map = readMap();
  if (tier) map[key] = tier;
  else delete map[key];
  writeMap(map);
}

/** The override tier for this journey (key / journey_type), or null (always null where the toggle is off). */
export function useJourneyDevTier(journeyKey: string | null | undefined): PlanTier | null {
  const tier = useSyncExternalStore(
    subscribe,
    () => devTierForJourney(readMap(), journeyKey),
    () => null
  );
  return DEV_TIER_TOGGLE_ENABLED ? tier : null;
}

// Mount count per journey so React StrictMode's dev remount (cleanup + mount in the
// same tick) does not count as leaving the dashboard.
const mountedJourneys = new Map<string, number>();

/** Clears this journey's override when its dashboard unmounts (navigating away, switching candidate). */
export function useClearJourneyDevTierOnExit(journeyKey: string | null | undefined) {
  useEffect(() => {
    const key = devTierJourneyKey(journeyKey);
    if (!DEV_TIER_TOGGLE_ENABLED || !key) return;
    mountedJourneys.set(key, (mountedJourneys.get(key) ?? 0) + 1);
    return () => {
      mountedJourneys.set(key, (mountedJourneys.get(key) ?? 1) - 1);
      setTimeout(() => {
        if ((mountedJourneys.get(key) ?? 0) <= 0) {
          mountedJourneys.delete(key);
          setJourneyDevTier(key, null);
        }
      }, 0);
    };
  }, [journeyKey]);
}
