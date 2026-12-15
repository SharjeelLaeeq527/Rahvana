"use client";

import { useMemo } from "react";
import type { WizardState } from "@/app/(main)/dashboard/hooks/useWizard";
import type { JourneyApplicant } from "@/types/applicant";
import { useCandidate } from "@/app/context/CandidateContext";
import { isApplicantScopedKey } from "@/lib/journey/applicantDataKeys";
import { attachApplicantFacts } from "@/lib/journey/applicantFacts";

/**
 * Principal + derivatives of the active candidate, or [] outside a CandidateProvider
 * (same defensive pattern StepView/DashboardView already use for useCandidate()).
 * Pass the journey's (unscoped) metadata to attach each person's facts (interview
 * outcome, 221(g) subtype), so per-person steps list only the people they apply to.
 */
export function useActiveApplicantsSafe(
  metadata?: Record<string, unknown> | null
): JourneyApplicant[] {
  let applicants: JourneyApplicant[];
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    applicants = useCandidate().activeApplicants ?? [];
  } catch {
    applicants = [];
  }
  return useMemo(() => attachApplicantFacts(applicants, metadata), [applicants, metadata]);
}

type ActionsLike = {
  updateMetadata: (data: Record<string, any>) => unknown;
  updateApplicantData?: (applicantId: string, patch: Record<string, unknown>) => Promise<void>;
  [key: string]: any;
};

/**
 * F-4 per-applicant steps. With an applicantId: state.metadata = case metadata + that
 * person's values (person wins), and updateMetadata splits person keys from case keys.
 * Without an applicantId: returns the inputs unchanged (case-scoped steps, IR-1/2/5).
 */
export function useApplicantScopedWizard<S extends WizardState, A extends ActionsLike>(
  state: S,
  actions: A,
  applicantId: string | null
): { state: S; actions: A } {
  const scopedState = useMemo(() => {
    if (!applicantId) return state;
    const all = (state.metadata?.applicants || {}) as Record<string, Record<string, unknown>>;
    return {
      ...state,
      metadata: { ...state.metadata, ...(all[applicantId] || {}), __applicantId: applicantId },
    } as S;
  }, [state, applicantId]);

  const scopedActions = useMemo(() => {
    if (!applicantId || !actions.updateApplicantData) return actions;
    return {
      ...actions,
      updateMetadata: async (data: Record<string, any>) => {
        const personPatch: Record<string, unknown> = {};
        const casePatch: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(data)) {
          if (isApplicantScopedKey(key)) personPatch[key] = value;
          else casePatch[key] = value;
        }
        if (Object.keys(personPatch).length > 0) {
          await actions.updateApplicantData!(applicantId, personPatch);
        }
        if (Object.keys(casePatch).length > 0) {
          await actions.updateMetadata(casePatch);
        }
      },
    } as A;
  }, [actions, applicantId]);

  return { state: scopedState, actions: scopedActions };
}
