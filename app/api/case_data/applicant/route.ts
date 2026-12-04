import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireActiveSession } from "@/lib/security/session-guard";
import { resolveOwnedJourney } from "@/lib/journey/resolveOwnedJourney";
import { findCandidateForJourneyKey } from "@/lib/candidate/candidateKeys";
import { invalidateInitializeCacheForUser } from "@/lib/journey/initializeCache";
import { buildApplicantRoster } from "@/app/components/journey-engine/journeyHelpers";
import { isF4JourneyType } from "@/lib/journey/f4ApplicantProjection";
import type { CandidateProfile } from "@/types/candidate";

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const sessionGuard = await requireActiveSession(supabase, request);
    if (!sessionGuard.ok) return sessionGuard.response;
    const { user } = sessionGuard.context;

    const body = (await request.json().catch(() => null)) as {
      journeyId?: string;
      journeyKey?: string;
      applicantId?: string;
      patch?: Record<string, unknown>;
    } | null;

    if (
      !body?.applicantId ||
      !body.patch ||
      typeof body.patch !== "object" ||
      Array.isArray(body.patch) ||
      (!body.journeyId && !body.journeyKey)
    ) {
      return NextResponse.json(
        { error: "journeyId (or journeyKey), applicantId, and patch object are required." },
        { status: 400 }
      );
    }

    // resolveOwnedJourney takes a JourneyRef: a row id, or a category/journey key
    const resolved = await resolveOwnedJourney(supabase, user.id, {
      journeyId: body.journeyId ?? null,
      journeyCategory: body.journeyKey ?? null,
    });
    if (!resolved) {
      return NextResponse.json({ error: "Journey not found." }, { status: 404 });
    }

    const { data: profileRow } = await supabase
      .from("user_profiles")
      .select("profile_details")
      .eq("id", user.id)
      .maybeSingle();

    const roster: CandidateProfile[] = Array.isArray(
      (profileRow?.profile_details as Record<string, unknown> | undefined)?.candidates
    )
      ? ((profileRow!.profile_details as Record<string, unknown>)
          .candidates as CandidateProfile[])
      : [];

    const candidate = findCandidateForJourneyKey(roster, resolved.journey_type);
    if (!candidate || !isF4JourneyType(resolved.journey_type)) {
      return NextResponse.json(
        { error: "Applicant-scoped case data requires an owning F-4 candidate." },
        { status: 400 }
      );
    }

    const applicants = buildApplicantRoster(candidate);
    const validApplicant = applicants.find(
      (a) => a.id === body.applicantId && !a.removed && a.status !== "removed"
    );
    if (!validApplicant) {
      return NextResponse.json(
        { error: "Applicant not found or removed on this F-4 candidate." },
        { status: 400 }
      );
    }

    const { data: mergedValue, error: rpcError } = await supabaseAdmin.rpc(
      "merge_case_data_applicant_entry",
      {
        p_journey_id: resolved.id,
        p_applicant_id: body.applicantId,
        p_patch: body.patch,
      }
    );

    if (rpcError) {
      return NextResponse.json({ error: rpcError.message }, { status: 500 });
    }

    invalidateInitializeCacheForUser(user.id, resolved.journey_type);

    return NextResponse.json({
      success: true,
      applicants: mergedValue ?? {},
    });
  } catch (error: unknown) {
    console.error("[api/case_data/applicant] Error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}
