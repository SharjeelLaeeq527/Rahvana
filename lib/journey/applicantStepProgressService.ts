import type { SupabaseClient } from "@supabase/supabase-js";
import type { JourneyApplicant, ApplicantStepState } from "@/types/applicant";
import { getStepApplicantProgress, type StepApplicantProgress } from "@/lib/journey/applicantHelpers";
import type { StepApplicantRules } from "@/lib/journey/applicantScope";
import { progressService, stepCompletionEngine } from "@/lib/journey/service";

export interface ParentStepRow {
  id: string;
  step_key: string;
  chapter_id: string;
  status: string;
  completion_percentage?: number | null;
  completed_at?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface ParentRecomputeResult {
  status: string;
  completion_percentage: number;
  completed_at: string | null;
  progress: StepApplicantProgress;
  changed: boolean;
}

/** Shape the rules + metadata into what getStepApplicantProgress expects. */
export function aggregateForStep(
  rules: StepApplicantRules,
  metadata: Record<string, unknown> | null | undefined,
  applicants: JourneyApplicant[]
): StepApplicantProgress {
  return getStepApplicantProgress(
    {
      applicant_scope: rules.scope,
      applicant_visible_when: rules.applicantVisibleWhen,
    },
    { applicants: (metadata?.applicants as Record<string, ApplicantStepState>) ?? {} },
    applicants
  );
}

/**
 * Bring the parent row in line with its sub-tasks.
 *  - all counted done  -> completed via StepCompletionEngine (existing progress path)
 *  - otherwise         -> in_progress (or not_started when nothing is done),
 *                         percentage = done/counted, completed_at cleared
 * `client` must be allowed to update this step (service role, or the owner's session).
 */
export async function recomputePerApplicantParent(
  step: ParentStepRow,
  journeyId: string,
  rules: StepApplicantRules,
  applicants: JourneyApplicant[],
  client: SupabaseClient
): Promise<ParentRecomputeResult> {
  const progress = aggregateForStep(rules, step.metadata, applicants);

  if (progress.isComplete) {
    if (step.status === "completed") {
      return {
        status: "completed",
        completion_percentage: 100,
        completed_at: step.completed_at ?? null,
        progress,
        changed: false,
      };
    }
    // Existing completion path (status/percentage/completed_at only; metadata untouched)
    await stepCompletionEngine.completeStep(step.id, journeyId);
    return {
      status: "completed",
      completion_percentage: 100,
      completed_at: new Date().toISOString(),
      progress,
      changed: true,
    };
  }

  const nextStatus = progress.done > 0 ? "in_progress" : "not_started";
  const nextPct = progress.pct;
  const changed =
    step.status !== nextStatus ||
    Number(step.completion_percentage ?? 0) !== nextPct ||
    (step.status === "completed" && step.completed_at != null);

  if (changed) {
    // Direct update: updateStepDB() ignores completed_at: null and never clears it.
    const { error } = await client
      .from("steps")
      .update({
        status: nextStatus,
        completion_percentage: nextPct,
        completed_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", step.id);
    if (error) throw new Error(error.message);

    // Keep chapter/journey counters right (parent-only counting).
    await progressService.calculateChapterProgress(step.chapter_id);
    await progressService.calculateJourneyProgress(journeyId);
  }

  return {
    status: nextStatus,
    completion_percentage: nextPct,
    completed_at: null,
    progress,
    changed,
  };
}
