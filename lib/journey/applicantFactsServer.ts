// Server side of lib/journey/applicantFacts.ts: reads the case_data a per-person
// visibility rule needs (the per-person "applicants" map + the case-level copies of
// applicant-scoped keys) for one journey, through the caller's RLS client.

import type { SupabaseClient } from "@supabase/supabase-js";
import { APPLICANT_SCOPED_KEYS } from "@/lib/journey/applicantDataKeys";

type CaseDataReader = Pick<SupabaseClient, "from">;

/**
 * { applicants, interviewOutcome, outcome221gSubtype, ... } for one journey, in the
 * metadata shape attachApplicantFacts expects. Returns {} on any read error, so callers
 * fall back to the roster-only rules instead of failing the request.
 */
export async function loadApplicantFactsMetadata(
  supabase: CaseDataReader,
  journeyId: string
): Promise<Record<string, unknown>> {
  try {
    const { data, error } = await supabase
      .from("case_data")
      .select("data_key, data_value")
      .eq("journey_id", journeyId)
      .in("data_key", ["applicants", ...APPLICANT_SCOPED_KEYS]);
    if (error || !Array.isArray(data)) return {};
    const out: Record<string, unknown> = {};
    for (const row of data as Array<{ data_key: string; data_value: unknown }>) {
      out[row.data_key] = row.data_value;
    }
    return out;
  } catch {
    return {};
  }
}
