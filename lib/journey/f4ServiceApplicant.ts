import type { SupabaseClient } from "@supabase/supabase-js";
import type { CandidateProfile } from "@/types/candidate";
import { journeyBaseCategory } from "@/lib/journey/journeyConfig";
import {
  PRINCIPAL_APPLICANT_ID,
  buildApplicantRoster,
  isF4JourneyType,
} from "@/lib/journey/applicantHelpers";

export type F4ServiceApplicantResult =
  | { ok: true; applicantId: string | null }
  | { ok: false; status: 400; error: string };

/**
 * F-4 journey service requests (Medical / PCC) belong to ONE applicant: the principal
 * sibling or one of their derivatives. Returns the applicant id to store on the row
 * (`null` for every non-F-4 journey) or a 400 when the id is missing or not on the
 * roster.
 *
 * `journeyType` is the owned journey row's `journey_type` ("f4", "f4_candidate2", ...),
 * never the JSON's "F4". The roster lives on the candidate in
 * `user_profiles.profile_details.candidates[].derivatives` (journeys have no metadata
 * column), so the applicant is checked there.
 */
export async function resolveF4ServiceApplicant(
  supabase: SupabaseClient,
  userId: string,
  journeyType: string | null | undefined,
  rawApplicantId: unknown,
  candidateId?: string | null
): Promise<F4ServiceApplicantResult> {
  if (!isF4JourneyType(journeyType)) return { ok: true, applicantId: null };

  const applicantId = typeof rawApplicantId === "string" ? rawApplicantId.trim() : "";
  if (!applicantId) {
    return { ok: false, status: 400, error: "Choose the applicant this request is for." };
  }
  if (applicantId === PRINCIPAL_APPLICANT_ID) return { ok: true, applicantId };

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("profile_details")
    .eq("id", userId)
    .maybeSingle();
  const roster: CandidateProfile[] = Array.isArray(profile?.profile_details?.candidates)
    ? (profile.profile_details.candidates as CandidateProfile[])
    : [];
  const f4Candidates = roster.filter((c) => journeyBaseCategory(c?.visaCategory) === "F-4");
  // The request names its candidate; fall back to every F-4 candidate for older clients.
  const scoped = candidateId ? f4Candidates.filter((c) => c.id === candidateId) : [];
  const candidates = scoped.length > 0 ? scoped : f4Candidates;

  const onRoster = candidates.some((c) =>
    buildApplicantRoster(c).some((a) => a.id === applicantId)
  );
  if (!onRoster) {
    return { ok: false, status: 400, error: "This applicant is not on this F-4 journey." };
  }
  return { ok: true, applicantId };
}
