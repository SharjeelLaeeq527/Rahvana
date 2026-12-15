import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireActiveSession } from "@/lib/security/session-guard";
import { getDevTierOverride } from "@/lib/dev/devTierOverride";
import { findApplicantOwnerForJourneyKey } from "@/lib/candidate/candidateKeys";
import { isF4JourneyType } from "@/lib/journey/f4ApplicantProjection";
import { invalidateInitializeCacheForUser } from "@/lib/journey/initializeCache";
import { resolveServerStepRules } from "@/lib/journey/applicantStepRules";
import {
  APPLICANT_STEP_STATUSES,
  applicantMatchesRule,
  buildApplicantRoster,
} from "@/lib/journey/applicantHelpers";
import { recomputePerApplicantParent } from "@/lib/journey/applicantStepProgressService";
import { attachApplicantFacts } from "@/lib/journey/applicantFacts";
import { loadApplicantFactsMetadata } from "@/lib/journey/applicantFactsServer";
import type { ApplicantStepStatus } from "@/types/applicant";
import type { CandidateProfile } from "@/types/candidate";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function fail(status: number, code: string, error: string) {
  return NextResponse.json({ success: false, code, error }, { status });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const sessionGuard = await requireActiveSession(supabase, request);
    if (!sessionGuard.ok) return sessionGuard.response;
    const { user } = sessionGuard.context;

    const stepId = (await params).id;
    if (!UUID_RE.test(stepId)) return fail(400, "VALIDATION_ERROR", "Invalid step id.");

    const body = (await request.json().catch(() => null)) as {
      applicantId?: unknown;
      status?: unknown;
    } | null;
    const applicantId = typeof body?.applicantId === "string" ? body.applicantId.trim() : "";
    const status = body?.status as ApplicantStepStatus;
    if (!applicantId) return fail(400, "VALIDATION_ERROR", "applicantId is required.");
    if (!APPLICANT_STEP_STATUSES.includes(status)) {
      return fail(400, "VALIDATION_ERROR", "status must be todo, done or joining_later.");
    }

    // 1. Step -> chapter -> journey, all through the owner's RLS session
    const { data: stepRow, error: stepErr } = await supabase
      .from("steps")
      .select(
        "id, step_key, chapter_id, status, completion_percentage, completed_at, metadata, chapters!inner(journey_id, journeys!inner(id, user_id, journey_type, subscription_tier))"
      )
      .eq("id", stepId)
      .eq("chapters.journeys.user_id", user.id)
      .maybeSingle();
    if (stepErr) return fail(500, "SERVER_ERROR", stepErr.message);
    if (!stepRow) return fail(404, "NOT_FOUND", "Step not found.");

    const journey = (stepRow as any).chapters.journeys as {
      id: string;
      journey_type: string;
      subscription_tier: string | null;
    };

    // 2. Same plan rule as POST /api/steps/[id]?action=complete
    // Dev tier bypass (local + staging only, see lib/dev/devTierOverride.ts); null on production.
    const devTier = await getDevTierOverride(journey.journey_type);
    const isFreeJourney = devTier
      ? devTier === "free"
      : !journey.subscription_tier || journey.subscription_tier === "free";
    if (isFreeJourney) {
      return fail(403, "UPGRADE_REQUIRED", "Upgrade required to complete steps");
    }

    // 3. Journey key -> owning F-4 sibling candidate
    if (!isF4JourneyType(journey.journey_type)) {
      return fail(400, "NOT_F4", "Applicant progress is only available on F-4 journeys.");
    }
    const { data: profileRow, error: profileErr } = await supabase
      .from("user_profiles")
      .select("profile_details")
      .eq("id", user.id)
      .maybeSingle();
    if (profileErr) return fail(500, "SERVER_ERROR", profileErr.message);
    const details = (profileRow?.profile_details || {}) as { candidates?: unknown };
    const roster = Array.isArray(details.candidates) ? (details.candidates as CandidateProfile[]) : [];
    const candidate = findApplicantOwnerForJourneyKey(roster, journey.journey_type);
    if (!candidate) return fail(400, "NO_CANDIDATE", "No F-4 candidate owns this journey.");

    // 4. Scope + applicant validation
    const rules = resolveServerStepRules(stepRow as any, journey.journey_type);
    if (rules.scope !== "per_applicant") {
      return fail(400, "CASE_SCOPED_STEP", "This step is not tracked per applicant.");
    }
    // Attach each person's facts (e.g. their own interview outcome): step 3.11 is only
    // for the people who were approved, 3.11b only for those with a 221(g).
    const applicants = attachApplicantFacts(
      buildApplicantRoster(candidate),
      await loadApplicantFactsMetadata(supabase, journey.id)
    );
    const applicant = applicants.find((a) => a.id === applicantId);
    if (
      !applicant ||
      !/^(principal|drv-[a-zA-Z0-9_-]{4,64})$/.test(applicantId)
    ) {
      return fail(400, "UNKNOWN_APPLICANT", "Applicant not found or removed on this journey.");
    }
    if (status === "joining_later" && applicant.relation === "Principal") {
      return fail(
        400,
        "PRINCIPAL_CANNOT_JOIN_LATER",
        "The main applicant cannot be marked as joining later."
      );
    }
    if (!applicantMatchesRule(applicant, rules.applicantVisibleWhen)) {
      return fail(400, "APPLICANT_NOT_ON_STEP", "This step does not apply to that applicant.");
    }

    // 5. Atomic merge of just this applicant's entry (server-only RPC, with table fallback if RPC not yet deployed or rejects legacy drv-* IDs)
    const { data: rpcMeta, error: rpcErr } = await supabaseAdmin.rpc(
      "set_step_applicant_status",
      { p_step_id: stepRow.id, p_applicant_id: applicantId, p_status: status }
    );

    let metadata = rpcMeta;
    if (rpcErr) {
      const msgLower = (rpcErr.message || "").toLowerCase();
      const missingRpc =
        rpcErr.code === "PGRST202" ||
        rpcErr.code === "42883" ||
        msgLower.includes("could not find the function") ||
        msgLower.includes("does not exist");
      const legacyIdRejectedByRpc =
        rpcErr.code === "22023" && msgLower.includes("invalid applicant id");

      if (!missingRpc && !legacyIdRejectedByRpc) {
        return fail(500, "SERVER_ERROR", rpcErr.message);
      }

      const prevMeta =
        stepRow.metadata &&
        typeof stepRow.metadata === "object" &&
        !Array.isArray(stepRow.metadata)
          ? (stepRow.metadata as Record<string, unknown>)
          : {};
      const prevApplicants =
        prevMeta.applicants &&
        typeof prevMeta.applicants === "object" &&
        !Array.isArray(prevMeta.applicants)
          ? (prevMeta.applicants as Record<string, Record<string, unknown>>)
          : {};

      const nextMeta = {
        ...prevMeta,
        applicants: {
          ...prevApplicants,
          [applicantId]: {
            ...(prevApplicants[applicantId] || {}),
            status,
            completedAt: status === "done" ? new Date().toISOString() : null,
          },
        },
      };

      const { error: updErr } = await supabaseAdmin
        .from("steps")
        .update({ metadata: nextMeta, updated_at: new Date().toISOString() })
        .eq("id", stepRow.id);

      if (updErr) return fail(500, "SERVER_ERROR", updErr.message);
      metadata = nextMeta;
    }

    // 6. Recompute the parent (completion engine only when the aggregate passes)
    const parent = await recomputePerApplicantParent(
      { ...(stepRow as any), metadata: metadata as Record<string, unknown> },
      journey.id,
      rules,
      applicants,
      supabaseAdmin
    );

    invalidateInitializeCacheForUser(user.id, journey.journey_type);

    return NextResponse.json({
      success: true,
      data: {
        stepId: stepRow.id,
        stepKey: stepRow.step_key,
        applicants: ((metadata as any)?.applicants ?? {}) as Record<string, unknown>,
        parent: {
          status: parent.status,
          completion_percentage: parent.completion_percentage,
          completed_at: parent.completed_at,
        },
        progress: parent.progress,
      },
    });
  } catch (error: unknown) {
    console.error("[api/steps/[id]/applicant-progress] Error:", error);
    return fail(
      500,
      "SERVER_ERROR",
      error instanceof Error ? error.message : "Internal server error"
    );
  }
}
