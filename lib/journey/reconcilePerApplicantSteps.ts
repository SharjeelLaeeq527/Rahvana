import type { SupabaseClient } from "@supabase/supabase-js";
import type { JourneyApplicant } from "@/types/applicant";
import { resolveServerStepRules } from "@/lib/journey/applicantStepRules";
import {
  recomputePerApplicantParent,
  type ParentStepRow,
} from "@/lib/journey/applicantStepProgressService";

export async function reconcilePerApplicantStepsForRosterChange(
  journeyId: string,
  applicants: JourneyApplicant[],
  client: SupabaseClient
): Promise<{ reopened: string[]; completed: string[] }> {
  const { data: journey, error: jErr } = await client
    .from("journeys")
    .select("id, journey_type")
    .eq("id", journeyId)
    .maybeSingle();
  if (jErr) throw new Error(jErr.message);
  if (!journey) return { reopened: [], completed: [] };

  const { data: rows, error } = await client
    .from("steps")
    .select("id, step_key, chapter_id, status, completion_percentage, completed_at, metadata, chapters!inner(journey_id)")
    .eq("chapters.journey_id", journeyId);
  if (error) throw new Error(error.message);

  const reopened: string[] = [];
  const completed: string[] = [];

  for (const row of (rows ?? []) as Array<ParentStepRow & { chapters?: unknown }>) {
    const rules = resolveServerStepRules(row, journey.journey_type);
    if (rules.scope !== "per_applicant") continue;

    const wasCompleted = row.status === "completed";
    const result = await recomputePerApplicantParent(row, journeyId, rules, applicants, client);

    if (wasCompleted && result.status !== "completed") reopened.push(row.step_key);
    if (!wasCompleted && result.status === "completed") completed.push(row.step_key);
  }

  return { reopened, completed };
}
