/**
 * Feature Access Rules Configuration
 *
 * Defines plan requirements and progress conditions for journey features.
 * This is a single source of truth for all journey feature access control.
 */

import { PlanTier } from "@/lib/entitlements/config";

export type CaseDataCondition = {
  key: string;
  operator: "equals" | "exists" | "not_equals" | "in";
  value?: string | string[];
};

export type JourneyFeatureAccessRule = {
  requiredTier: PlanTier;
  conditions?: {
    all?: CaseDataCondition[];
    any?: CaseDataCondition[];
  };
  lockedMessage?: string;
  progressReason?: string;
};

/**
 * Central registry of all journey features and their access rules.
 *
 * Currently implementing:
 * - 221g (action_221g): Executive tier + interview outcome recorded as "221g"
 * - medical_booking: Executive tier + DQ date recorded
 * - pcc_filing: Executive tier + DQ date recorded
 *
 */
export const JOURNEY_FEATURE_ACCESS_RULES: Record<string, JourneyFeatureAccessRule> = {
  action_221g: {
    requiredTier: "executive",
    conditions: {
      all: [
        {
          key: "interviewOutcome",
          operator: "equals",
          value: "221g",
        },
      ],
    },
    lockedMessage:
      "This tool is available to Executive plan members once your interview outcome is recorded as 221(g).",
    progressReason:
      "This tool becomes available when your interview outcome is recorded as 221(g).",
  },

  medical_booking: {
    requiredTier: "executive",
    conditions: {
      all: [
        {
          key: "dqDate",
          operator: "exists",
        },
      ],
    },
    lockedMessage:
      "Medical service requests are available to Executive plan members once your Documentarily Qualified (DQ) date is recorded.",
    progressReason:
      "This service becomes available once your Documentarily Qualified date is recorded.",
  },

  pcc_filing: {
    requiredTier: "executive",
    conditions: {
      all: [
        {
          key: "dqDate",
          operator: "exists",
        },
      ],
    },
    lockedMessage:
      "PCC service requests are available to Executive plan members once your Documentarily Qualified (DQ) date is recorded.",
    progressReason:
      "This service becomes available once your Documentarily Qualified date is recorded.",
  },
};

// Checks if a feature exists in the access rules registry.
export function isFeatureRegistered(featureKey: string): boolean {
  return featureKey in JOURNEY_FEATURE_ACCESS_RULES;
}

// Gets the access rule for a feature.
export function getFeatureAccessRule(featureKey: string): JourneyFeatureAccessRule | null {
  return JOURNEY_FEATURE_ACCESS_RULES[featureKey] ?? null;
}

// Returns all registered features that have progress conditions.
export function getProgressDependentFeatures(): string[] {
  return Object.entries(JOURNEY_FEATURE_ACCESS_RULES)
    .filter(([_, rule]) => rule.conditions)
    .map(([key]) => key);
}

// Extracts all case_data keys required by any feature's access rules.
// This is used by the backend to fetch only the necessary case data.
export function getRequiredCaseDataKeys(): string[] {
  const keys = new Set<string>();

  Object.values(JOURNEY_FEATURE_ACCESS_RULES).forEach((rule) => {
    if (rule.conditions) {
      const extractKeys = (conditions: CaseDataCondition[] | undefined) => {
        conditions?.forEach((cond) => keys.add(cond.key));
      };
      extractKeys(rule.conditions.all);
      extractKeys(rule.conditions.any);
    }
  });

  return Array.from(keys);
}
