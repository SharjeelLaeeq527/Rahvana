import { NextRequest, NextResponse } from "next/server";
import { stepService } from "@/lib/journey/service";
import * as db from "@/lib/journey/data-access";
import type { StepUpdate } from "@/lib/journey/types";
import { stepCompletionEngine } from "@/lib/journey/service";
import { resolveServerStepRules } from "@/lib/journey/applicantStepRules";
import { aggregateForStep } from "@/lib/journey/applicantStepProgressService";
import { buildApplicantRoster } from "@/lib/journey/applicantHelpers";
import { attachApplicantFacts } from "@/lib/journey/applicantFacts";
import { loadApplicantFactsMetadata } from "@/lib/journey/applicantFactsServer";
import { findApplicantOwnerForJourneyKey } from "@/lib/candidate/candidateKeys";
import { createClient } from "@/lib/supabase/server";
import { getDevTierOverride } from "@/lib/dev/devTierOverride";
import type { CandidateProfile } from "@/types/candidate";
import { E, msg, normalizeError } from "@/lib/errors";
import { getBaseVisaCategory } from "@/lib/candidate/visaCategory";

/**
 * For a per_applicant parent: { perApplicant: true, isComplete } from the server-side
 * aggregate. For every other step: { perApplicant: false }.
 */
async function perApplicantGate(
  step: { step_key: string; metadata?: any },
  journeyType: string,
  journeyId: string
) {
  const rules = resolveServerStepRules(step, journeyType);
  if (rules.scope !== "per_applicant") return { perApplicant: false as const };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const { data: profileRow } = await supabase
    .from("user_profiles")
    .select("profile_details")
    .eq("id", auth.user?.id ?? "")
    .maybeSingle();
  const details = (profileRow?.profile_details || {}) as { candidates?: unknown };
  const roster = Array.isArray(details.candidates) ? (details.candidates as CandidateProfile[]) : [];
  const candidate = findApplicantOwnerForJourneyKey(roster, journeyType);
  // Per-person facts (own interview outcome) decide who a post-interview step is for.
  const applicants = attachApplicantFacts(
    buildApplicantRoster(candidate),
    await loadApplicantFactsMetadata(supabase, journeyId)
  );
  const progress = aggregateForStep(rules, step.metadata, applicants);
  return { perApplicant: true as const, isComplete: progress.isComplete };
}

// GET /api/steps/[id] - Get step details with metadata and visibility context
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const stepId = (await params).id;

    // Get step
    const step = await db.getStepDB(stepId);
    if (!step) {
      return NextResponse.json(
        { error: msg(E.CASE_DATA_NOT_FOUND), code: "NOT_FOUND" },
        { status: 404 }
      );
      return NextResponse.json({ error: "Step not found", code: "NOT_FOUND" }, { status: 404 });
    }

    // Get chapter to access journey
    const chapter = await db.getChapterDB(step.chapter_id);
    if (!chapter) {
      return NextResponse.json(
        { error: msg(E.CASE_DATA_NOT_FOUND), code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    // Get case data for the journey (needed for visibility/dependency evaluation)
    const caseData = await db.getCaseDataForJourneyDB(chapter.journey_id);
    const caseDataMap = caseData.reduce(
      (acc, cd) => {
        acc[cd.data_key] = cd.data_value;
        return acc;
      },
      {} as Record<string, unknown>
    );

    // Get step details with visibility info
    const stepDetails = await stepService.getStepDetails(stepId, caseDataMap);

    // Get dependent steps (if this step is completed, what unlocks)
    const dependentSteps =
      step.status === "completed"
        ? await stepCompletionEngine.getDependentSteps(stepId, step.chapter_id)
        : [];

    return NextResponse.json(
      {
        success: true,
        data: {
          ...stepDetails,
          dependent_steps: dependentSteps,
          case_data_context: caseDataMap,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(`Error in GET /api/steps/[id]:`, error);
    const norm = normalizeError(error, E.TOOL_CASE_FETCH_FAILED);

    if (norm.code === E.AUTH_UNAUTHORIZED) {
      return NextResponse.json(
        { error: msg(E.AUTH_UNAUTHORIZED), code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    if (norm.code === E.CASE_DATA_NOT_FOUND) {
      return NextResponse.json(
        { error: msg(E.CASE_DATA_NOT_FOUND), code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        error: msg(E.AUTH_UNEXPECTED_ERROR),
        code: "SERVER_ERROR",
      },
      { status: 500 }
    );
  }
}

// PATCH /api/steps/[id] - Update step details
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const stepId = (await params).id;
    const updates: StepUpdate = await request.json();

    const existing = await db.getStepDB(stepId);
    if (!existing) {
      return NextResponse.json(
        { error: msg(E.CASE_DATA_NOT_FOUND), code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    // Never let a client replace metadata.applicants (sub-task state is server-owned).
    if (updates.metadata !== undefined) {
      const current = (existing.metadata || {}) as Record<string, unknown>;
      const incoming = { ...(updates.metadata as Record<string, unknown>) };
      delete incoming.applicants;
      updates.metadata = {
        ...current,
        ...incoming,
        ...(current.applicants !== undefined && { applicants: current.applicants }),
      };
    }

    // A status write on a per_applicant parent must agree with its sub-tasks.
    if (updates.status) {
      const chapter = await db.getChapterDB(existing.chapter_id);
      const journey = chapter ? await db.getJourneyDB(chapter.journey_id) : null;
      if (journey) {
        const gate = await perApplicantGate(existing, journey.journey_type, journey.id);
        if (gate.perApplicant) {
          return NextResponse.json(
            {
              error: "Per-applicant steps are updated per person.",
              code: "PER_APPLICANT_STEP",
            },
            { status: 409 }
          );
        }
      }
    }

    const result = await stepService.updateStep(stepId, updates);

    return NextResponse.json({ success: true, data: result }, { status: 200 });
  } catch (error) {
    console.error(`Error in PATCH /api/steps/[id]:`, error);
    const norm = normalizeError(error, E.TOOL_CASE_FETCH_FAILED);

    if (norm.code === E.AUTH_UNAUTHORIZED) {
      return NextResponse.json(
        { error: msg(E.AUTH_UNAUTHORIZED), code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    if (norm.code === E.CASE_DATA_NOT_FOUND) {
      return NextResponse.json(
        { error: msg(E.CASE_DATA_NOT_FOUND), code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        error: msg(E.AUTH_UNEXPECTED_ERROR),
        code: "SERVER_ERROR",
        details: msg(E.AUTH_UNEXPECTED_ERROR),
      },
      { status: 500 }
    );
  }
}

// POST /api/steps/[id]/complete - Mark step as completed
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const stepId = (await params).id;
    const action = request.nextUrl.searchParams.get("action");

    if (action !== "complete") {
      return NextResponse.json(
        { error: "Unknown action", code: "VALIDATION_ERROR" },
        { status: 400 }
      );
    }

    const body: any = await request.json();

    // Get step to find its journey context
    const step = await db.getStepDB(stepId);
    if (!step) {
      return NextResponse.json(
        { error: msg(E.CASE_DATA_NOT_FOUND), code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    // Get chapter to find journey
    const chapter = await db.getChapterDB(step.chapter_id);
    if (!chapter) {
      return NextResponse.json(
        { error: msg(E.CASE_DATA_NOT_FOUND), code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    // Check journey subscription tier — free plan users cannot complete steps
    const journey = await db.getJourneyDB(chapter.journey_id);
    // Dev tier bypass (local + staging only, see lib/dev/devTierOverride.ts); null on production.
    const devTier = journey ? await getDevTierOverride(journey.journey_type) : null;
    const isFreeJourney = devTier
      ? devTier === "free"
      : !journey?.subscription_tier || journey.subscription_tier === "free";
    if (!journey || isFreeJourney) {
      return NextResponse.json(
        { error: "Upgrade required to complete steps", code: "UPGRADE_REQUIRED" },
        { status: 403 }
      );
    }

    const gate = await perApplicantGate(step, journey.journey_type, journey.id);
    if (gate.perApplicant && !gate.isComplete) {
      return NextResponse.json(
        {
          error: "Complete this step for each applicant first.",
          code: "PER_APPLICANT_INCOMPLETE",
        },
        { status: 409 }
      );
    }

    if (getBaseVisaCategory(journey.journey_type) === "F-1 Student Visa") {
      const dependencyCheck = await stepCompletionEngine.checkDependencies(
        stepId,
        journey.id
      );
    
      if (!dependencyCheck.all_dependencies_met) {
        return NextResponse.json(
          {
            success: false,
            error: "Complete the prerequisite steps before this step.",
            code: "DEPENDENCIES_INCOMPLETE",
            pending_dependencies: dependencyCheck.pending_dependencies,
          },
          { status: 409 }
        );
      }
    }    

    // Complete step with journey context
    const result = await stepService.completeStep(stepId, chapter.journey_id, body);

    return NextResponse.json({ success: true, data: result }, { status: 200 });
  } catch (error) {
    console.error(`Error in POST /api/steps/[id]/complete:`, error);
    const norm = normalizeError(error, E.TOOL_VISA_SUBMIT_FAILED);

    if (norm.code === E.AUTH_UNAUTHORIZED) {
      return NextResponse.json(
        { error: msg(E.AUTH_UNAUTHORIZED), code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    if (norm.code === E.DASH_JOURNEY_STEP_LOCKED) {
      return NextResponse.json(
        {
          error: msg(E.DASH_JOURNEY_STEP_LOCKED),
          code: "INVALID_STATE",
        },
        { status: 400 }
      );
    }

    if (norm.code === E.CASE_DATA_VALIDATION_FAILED) {
      return NextResponse.json(
        {
          error: msg(E.CASE_DATA_VALIDATION_FAILED),
          code: "VALIDATION_ERROR",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        error: msg(E.AUTH_UNEXPECTED_ERROR),
        code: "SERVER_ERROR",
      },
      { status: 500 }
    );
  }
}

// DELETE /api/steps/[id] - Delete a step
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const stepId = (await params).id;

    // Check if step exists
    const step = await db.getStepDB(stepId);
    if (!step) {
      return NextResponse.json({ error: "Step not found", code: "NOT_FOUND" }, { status: 404 });
      return NextResponse.json(
        { error: msg(E.CASE_DATA_NOT_FOUND), code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    // Delete step
    await db.deleteStepDB(stepId);

    return NextResponse.json(
      {
        success: true,
        data: {
          deleted_id: stepId,
          message: "Step deleted successfully",
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(`Error in DELETE /api/steps/[id]:`, error);

    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
      return NextResponse.json(
        { error: msg(E.AUTH_UNAUTHORIZED), code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    return NextResponse.json(
      {
        error: "Failed to delete step",
        code: "SERVER_ERROR",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
