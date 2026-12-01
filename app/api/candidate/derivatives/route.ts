import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireActiveSession } from "@/lib/security/session-guard";
import { getJourneyKeyForCandidate } from "@/lib/candidate/candidateKeys";
import {
  validateAndNormalizeDerivatives,
  type DerivativeInput,
} from "@/lib/candidate/derivatives";
import type { CandidateProfile } from "@/types/candidate";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const sessionGuard = await requireActiveSession(supabase, request);
    if (!sessionGuard.ok) return sessionGuard.response;
    const { user } = sessionGuard.context;

    const body = (await request.json().catch(() => ({}))) as {
      candidateId?: unknown;
      journeyId?: unknown;
      derivatives?: unknown;
    };

    const candidateId =
      typeof body.candidateId === "string" && body.candidateId.trim()
        ? body.candidateId.trim()
        : null;

    if (!candidateId) {
      return NextResponse.json({ error: "candidateId is required." }, { status: 400 });
    }

    if (!Array.isArray(body.derivatives)) {
      return NextResponse.json({ error: "derivatives array is required." }, { status: 400 });
    }

    const validation = validateAndNormalizeDerivatives(body.derivatives as DerivativeInput[]);
    if (!validation.valid) {
      return NextResponse.json(
        { error: validation.errors[0] || "Invalid derivative entries.", errors: validation.errors },
        { status: 400 }
      );
    }

    const { data: profileRow, error: fetchError } = await supabase
      .from("user_profiles")
      .select("profile_details")
      .eq("id", user.id)
      .maybeSingle();

    if (fetchError && fetchError.code !== "PGRST116") {
      console.error("[candidate/derivatives] Error fetching profile:", fetchError);
      return NextResponse.json({ error: "Failed to fetch profile." }, { status: 500 });
    }

    const profileDetails = (profileRow?.profile_details || {}) as Record<string, unknown>;
    const roster: CandidateProfile[] = Array.isArray(profileDetails.candidates)
      ? (profileDetails.candidates as CandidateProfile[])
      : [];

    const idx = roster.findIndex((c) => c.id === candidateId);
    if (idx < 0) {
      return NextResponse.json({ error: "Candidate not found." }, { status: 404 });
    }

    const updatedCandidate: CandidateProfile = {
      ...roster[idx],
      derivatives: validation.derivatives,
    };
    const updatedRoster = [...roster];
    updatedRoster[idx] = updatedCandidate;

    const now = new Date().toISOString();
    const { error: saveError } = await supabaseAdmin
      .from("user_profiles")
      .update({
        profile_details: {
          ...profileDetails,
          candidates: updatedRoster,
        },
        updated_at: now,
      })
      .eq("id", user.id);

    if (saveError) {
      console.error("[candidate/derivatives] Error saving derivatives:", saveError);
      return NextResponse.json({ error: "Failed to save derivative roster." }, { status: 500 });
    }

    // Mirror derivative flags into journey case_data so visible_when stays in sync server-side.
    const journeyId = typeof body.journeyId === "string" ? body.journeyId.trim() : null;
    const journeyKey = getJourneyKeyForCandidate(updatedCandidate);

    let targetJourneyId = journeyId;
    if (!targetJourneyId && journeyKey) {
      const { data: jRow } = await supabase
        .from("journeys")
        .select("id")
        .eq("user_id", user.id)
        .eq("journey_type", journeyKey)
        .maybeSingle();
      targetJourneyId = jRow?.id || null;
    }

    if (targetJourneyId) {
      const mirrorEntries: Array<{
        key: string;
        value: unknown;
        type: "boolean" | "number";
      }> = [
        { key: "hasDerivativeSpouse", value: validation.flags.hasDerivativeSpouse, type: "boolean" },
        {
          key: "hasDerivativeChildren",
          value: validation.flags.hasDerivativeChildren,
          type: "boolean",
        },
        { key: "derivativeCount", value: validation.flags.derivativeCount, type: "number" },
      ];

      for (const entry of mirrorEntries) {
        const { error: cdError } = await supabase.from("case_data").upsert(
          {
            journey_id: targetJourneyId,
            data_key: entry.key,
            data_value: entry.value,
            data_type: entry.type,
            source: "user_input",
            is_verified: true,
            updated_at: now,
          },
          { onConflict: "journey_id,data_key" }
        );
        if (cdError) {
          console.warn("[candidate/derivatives] Non-fatal case_data mirror warning:", cdError);
        }
      }
    }

    return NextResponse.json({
      success: true,
      candidate: updatedCandidate,
      candidates: updatedRoster,
      flags: validation.flags,
      warnings: validation.warnings,
    });
  } catch (error) {
    console.error("[candidate/derivatives] Unexpected error:", error);
    return NextResponse.json({ error: "Unexpected error saving derivatives." }, { status: 500 });
  }
}
