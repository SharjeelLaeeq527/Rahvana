/**
 * App Group Item Access Helper
 *
 * Combines plan-based access (existing) with progress-based access (new).
 * This helps AppGroupModal determine the final access state and appropriate message.
 */

import { FeatureAccessResult } from "./featureAccessEvaluator";

export type ItemAccessState = {
  accessible: boolean;
  lockedReason: "plan" | "progress" | null;
  primaryMessage?: string;
  secondaryMessage?: string;
};

/**
 * Combines plan entitlement access with progress-based feature access.
 *
 * Priority:
 * 1. If locked by plan tier → show plan lock
 * 2. If locked by progress conditions → show progress lock
 * 3. Otherwise accessible
 *
 * @param isPlanLocked - From existing plan.isLocked()
 * @param featureAccess - From new feature access API
 * @param planLockMessage - Message to show if plan locked
 * @returns Combined access state
 */
export function getItemAccessState(
  isPlanLocked: boolean,
  featureAccess: FeatureAccessResult | undefined,
  planLockMessage?: string
): ItemAccessState {
  // If the item has progress conditions (registered in feature access rules)
  if (featureAccess) {
    // Progress lock takes precedence over plan lock
    // (a user might have the right plan but not the right progress)
    if (featureAccess.reason === "progress_locked") {
      return {
        accessible: false,
        lockedReason: "progress",
        primaryMessage: featureAccess.message,
      };
    }

    // Plan lock (from feature access evaluator)
    if (featureAccess.reason === "plan_locked") {
      return {
        accessible: false,
        lockedReason: "plan",
        primaryMessage: featureAccess.message,
      };
    }

    // No lock from feature access → check legacy plan lock
    if (isPlanLocked) {
      return {
        accessible: false,
        lockedReason: "plan",
        primaryMessage:
          planLockMessage || "This feature requires a higher plan tier.",
      };
    }

    // Fully accessible
    return {
      accessible: true,
      lockedReason: null,
    };
  }

  // No progress conditions registered → use legacy plan lock only
  if (isPlanLocked) {
    return {
      accessible: false,
      lockedReason: "plan",
      primaryMessage:
        planLockMessage || "This feature requires a higher plan tier.",
    };
  }

  return {
    accessible: true,
    lockedReason: null,
  };
}

//Determines what label to show for a locked item.
export function getLockedItemLabel(
  lockedReason: "plan" | "progress" | null
): string {
  if (lockedReason === "progress") {
    return "Progress Required";
  }
  if (lockedReason === "plan") {
    return "Upgrade Required";
  }
  return "Available";
}

//Determines what CTA button text to use.
export function getLockedItemCTA(
  lockedReason: "plan" | "progress" | null
): string {
  if (lockedReason === "progress") {
    return "Waiting for Progress";
  }
  if (lockedReason === "plan") {
    return "Upgrade";
  }
  return "Open";
}
