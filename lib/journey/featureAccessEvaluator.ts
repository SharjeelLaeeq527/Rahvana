/**
 * Feature Access Evaluator
 * 
 * Evaluates whether a user can access a journey feature based on:
 * - Plan tier entitlement
 * - Case data progress conditions
 */

import { PlanTier } from "@/lib/entitlements/config";
import {
  getFeatureAccessRule,
  type CaseDataCondition,
  type JourneyFeatureAccessRule,
} from "./featureAccessRules";

export type FeatureAccessReason = "plan_locked" | "progress_locked" | null;

export type FeatureAccessResult = {
  accessible: boolean;
  reason: FeatureAccessReason;
  message?: string;
};

// Checks if a case data value satisfies a condition.
function evaluateCondition(
  condition: CaseDataCondition,
  caseData: Record<string, unknown>
): boolean {
  const value = caseData[condition.key];

  switch (condition.operator) {
    case "equals":
      return value === condition.value;

    case "exists":
      return value !== null && value !== undefined && value !== "";

    case "not_equals":
      return value !== condition.value;

    case "in":
      if (!Array.isArray(condition.value)) return false;
      return condition.value.includes(value as string);

    default:
      return false;
  }
}

// Evaluates a set of conditions (all must pass).
function evaluateAllConditions(
  conditions: CaseDataCondition[] | undefined,
  caseData: Record<string, unknown>
): boolean {
  if (!conditions || conditions.length === 0) return true;
  return conditions.every((cond) => evaluateCondition(cond, caseData));
}

// Evaluates a set of conditions (any must pass).
function evaluateAnyConditions(
  conditions: CaseDataCondition[] | undefined,
  caseData: Record<string, unknown>
): boolean {
  if (!conditions || conditions.length === 0) return true;
  return conditions.some((cond) => evaluateCondition(cond, caseData));
}

/**
 * Evaluates the progress conditions for a feature.
 * Returns true if the conditions allow access, false otherwise.
 */
function evaluateProgressConditions(
  rule: JourneyFeatureAccessRule,
  caseData: Record<string, unknown>
): boolean {
  if (!rule.conditions) return true;

  const allConditionsMet = evaluateAllConditions(rule.conditions.all, caseData);
  const anyConditionsMet = evaluateAnyConditions(rule.conditions.any, caseData);

  // If both are specified, both must be satisfied
  if (rule.conditions.all && rule.conditions.any) {
    return allConditionsMet && anyConditionsMet;
  }

  // If only one is specified, that one must be satisfied
  if (rule.conditions.all) return allConditionsMet;
  if (rule.conditions.any) return anyConditionsMet;

  return true;
}

/**
 * Evaluates access to a feature.
 *
 * Returns:
 * - accessible: true if user can access
 * - reason: "plan_locked" if plan tier is insufficient, "progress_locked" if
 *   progress conditions aren't met, null otherwise
 * - message: human-readable explanation of why access is restricted
 *
 * @param featureKey - The feature to check (e.g., "221g", "medical_service")
 * @param userPlanTier - The user's current plan tier
 * @param caseData - The journey's case data (must include required keys)
 * @returns FeatureAccessResult
 */
export function evaluateFeatureAccess(
  featureKey: string,
  userPlanTier: PlanTier,
  caseData: Record<string, unknown> = {}
): FeatureAccessResult {
  const rule = getFeatureAccessRule(featureKey);

  // Feature not registered — allow access by default
  if (!rule) {
    return {
      accessible: true,
      reason: null,
    };
  }

  // Check plan tier
  const tierHierarchy: PlanTier[] = ["free", "basic", "premium", "executive"];
  const userTierIndex = tierHierarchy.indexOf(userPlanTier);
  const requiredTierIndex = tierHierarchy.indexOf(rule.requiredTier);

  if (userTierIndex < requiredTierIndex) {
    return {
      accessible: false,
      reason: "plan_locked",
      message: rule.lockedMessage,
    };
  }

  // Check progress conditions
  if (!evaluateProgressConditions(rule, caseData)) {
    return {
      accessible: false,
      reason: "progress_locked",
      message: rule.progressReason,
    };
  }

  return {
    accessible: true,
    reason: null,
  };
}

/**
 * Batch evaluates access to multiple features.
 * Useful for the API endpoint to return all feature access decisions at once.
 */
export function evaluateMultipleFeatures(
  featureKeys: string[],
  userPlanTier: PlanTier,
  caseData: Record<string, unknown> = {}
): Record<string, FeatureAccessResult> {
  const results: Record<string, FeatureAccessResult> = {};

  for (const featureKey of featureKeys) {
    results[featureKey] = evaluateFeatureAccess(
      featureKey,
      userPlanTier,
      caseData
    );
  }

  return results;
}
