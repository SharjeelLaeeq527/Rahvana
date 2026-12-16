/**
 * useJourneyFeatureAccess Hook
 *
 * Fetches and caches feature access decisions for a journey.
 * Use this in components to gate feature visibility and show appropriate lock messages.
 */

import { useEffect, useState, useCallback } from "react";
import { FeatureAccessResult } from "@/lib/journey/featureAccessEvaluator";

type UseJourneyFeatureAccessState = {
  isLoading: boolean;
  error: Error | null;
  features: Record<string, FeatureAccessResult>;
};

const initialState: UseJourneyFeatureAccessState = {
  isLoading: true,
  error: null,
  features: {},
};

export function useJourneyFeatureAccess(journeyId: string | null | undefined, enabled = true) {
  const [state, setState] = useState<UseJourneyFeatureAccessState>(initialState);

  useEffect(() => {
    if (!journeyId || !enabled) {
      setState((s) => ({ ...s, isLoading: false }));
      return;
    }

    const fetchAccess = async () => {
      try {
        setState((s) => ({ ...s, isLoading: true, error: null }));

        const response = await fetch(`/api/journeys/${journeyId}/feature-access`);

        if (!response.ok) {
          throw new Error(`Feature access API failed: ${response.statusText}`);
        }

        const data = await response.json();

        setState({
          isLoading: false,
          error: null,
          features: data.features || {},
        });
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        setState((s) => ({ ...s, isLoading: false, error }));
      }
    };

    fetchAccess();
  }, [journeyId, enabled]);

  /**
   * Check if a specific feature is accessible.
   * Returns the full access result including reason and message.
   */
  const checkFeature = useCallback(
    (featureKey: string): FeatureAccessResult => {
      return (
        state.features[featureKey] || {
          accessible: true,
          reason: null,
        }
      );
    },
    [state.features]
  );

  // Check if a feature is locked by plan tier.
  const isLockedByPlan = useCallback(
    (featureKey: string): boolean => {
      const result = state.features[featureKey];
      return result?.reason === "plan_locked";
    },
    [state.features]
  );

  // Check if a feature is locked by progress conditions.
  const isLockedByProgress = useCallback(
    (featureKey: string): boolean => {
      const result = state.features[featureKey];
      return result?.reason === "progress_locked";
    },
    [state.features]
  );

  // Check if a feature is accessible.
  const isAccessible = useCallback(
    (featureKey: string): boolean => {
      const result = state.features[featureKey];
      return result?.accessible ?? true;
    },
    [state.features]
  );

  // Get the lock message for a feature (if locked).
  const getLockMessage = useCallback(
    (featureKey: string): string | undefined => {
      const result = state.features[featureKey];
      return result?.message;
    },
    [state.features]
  );

  return {
    isLoading: state.isLoading,
    error: state.error,
    features: state.features,
    checkFeature,
    isLockedByPlan,
    isLockedByProgress,
    isAccessible,
    getLockMessage,
  };
}
