import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireActiveSession } from "@/lib/security/session-guard";
import { resolveOwnedJourney } from "@/lib/journey/resolveOwnedJourney";
import { findApplicantOwnerForJourneyKey } from "@/lib/candidate/candidateKeys";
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
        {
          error: "journeyId (or journeyKey), applicantId, and patch object are required.",
          code: "BAD_REQUEST",
        },
        { status: 400 }
      );
    }

    // resolveOwnedJourney takes a JourneyRef: a row id, or a category/journey key
    const resolved = await resolveOwnedJourney(supabaseAdmin, user.id, {
      journeyId: body.journeyId ?? null,
      journeyCategory: body.journeyKey ?? null,
    });
    if (!resolved) {
      console.warn("[api/case_data/applicant] Journey not found for user", {
        userId: user.id,
        journeyId: body.journeyId,
        journeyKey: body.journeyKey,
      });
      return NextResponse.json({ error: "Journey not found.", code: "NOT_FOUND" }, { status: 404 });
    }

    const { data: profileRow, error: profileError } = await supabaseAdmin
      .from("user_profiles")
      .select("profile_details")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      console.error("[api/case_data/applicant] Profile read error:", profileError);
      return NextResponse.json({ error: profileError.message }, { status: 500 });
    }

    const roster: CandidateProfile[] = Array.isArray(
      (profileRow?.profile_details as Record<string, unknown> | undefined)?.candidates
    )
      ? ((profileRow!.profile_details as Record<string, unknown>)
          .candidates as CandidateProfile[])
      : [];

    if (!isF4JourneyType(resolved.journey_type)) {
      return NextResponse.json(
        { error: "Applicant-scoped case data is only used on F-4 journeys.", code: "NOT_F4" },
        { status: 400 }
      );
    }
    const candidate = findApplicantOwnerForJourneyKey(roster, resolved.journey_type);
    if (!candidate) {
      console.warn("[api/case_data/applicant] No roster candidate for journey", {
        userId: user.id,
        journeyType: resolved.journey_type,
      });
      return NextResponse.json(
        { error: "No sibling candidate owns this F-4 journey.", code: "NO_CANDIDATE" },
        { status: 400 }
      );
    }

    const applicants = buildApplicantRoster(candidate);
    const validApplicant = applicants.find(
      (a) => a.id === body.applicantId && !a.removed && a.status !== "removed"
    );
    if (
      !validApplicant ||
      !/^(principal|drv-[a-zA-Z0-9_-]{4,64})$/.test(body.applicantId)
    ) {
      return NextResponse.json(
        {
          error: "Applicant not found or removed on this F-4 candidate.",
          code: "UNKNOWN_APPLICANT",
        },
        { status: 400 }
      );
    }

    const { data: rpcMerged, error: rpcError } = await supabaseAdmin.rpc(
      "merge_case_data_applicant_entry",
      {
        p_journey_id: resolved.id,
        p_applicant_id: body.applicantId,
        p_patch: body.patch,
      }
    );

    let mergedValue = rpcMerged;
    if (rpcError) {
      const msgLower = (rpcError.message || "").toLowerCase();
      const missingRpc =
        rpcError.code === "PGRST202" ||
        rpcError.code === "42883" ||
        msgLower.includes("could not find the function") ||
        msgLower.includes("does not exist");
      const legacyIdRejectedByRpc =
        rpcError.code === "22023" && msgLower.includes("invalid applicant id");

      if (!missingRpc && !legacyIdRejectedByRpc) {
        console.error("[api/case_data/applicant] RPC error:", rpcError);
        return NextResponse.json({ error: rpcError.message }, { status: 500 });
      }

      // Fallback when migration 20261201_applicant_step_progress.sql has not been applied yet
      const { data: existingRow, error: readErr } = await supabaseAdmin
        .from("case_data")
        .select("data_value")
        .eq("journey_id", resolved.id)
        .eq("data_key", "applicants")
        .maybeSingle();

      if (readErr) {
        return NextResponse.json({ error: readErr.message }, { status: 500 });
      }

      const currentApplicants =
        existingRow?.data_value &&
        typeof existingRow.data_value === "object" &&
        !Array.isArray(existingRow.data_value)
          ? (existingRow.data_value as Record<string, Record<string, unknown>>)
          : {};

      const nextApplicants = {
        ...currentApplicants,
        [body.applicantId]: {
          ...(currentApplicants[body.applicantId] || {}),
          ...body.patch,
        },
      };

      const nowIso = new Date().toISOString();
      const { error: upsertErr } = await supabaseAdmin.from("case_data").upsert(
        {
          journey_id: resolved.id,
          data_key: "applicants",
          data_value: nextApplicants,
          data_type: "object",
          source: "user_input",
          captured_at: nowIso,
          updated_at: nowIso,
        },
        { onConflict: "journey_id,data_key" }
      );

      if (upsertErr) {
        console.error("[api/case_data/applicant] Fallback upsert error:", upsertErr);
        return NextResponse.json({ error: upsertErr.message }, { status: 500 });
      }
      mergedValue = nextApplicants;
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
