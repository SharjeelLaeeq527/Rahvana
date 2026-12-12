import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireActiveSession } from "@/lib/security/session-guard";
import { getJourneyKeyForCandidate } from "@/lib/candidate/candidateKeys";
import { getVisaCategoryForRelation } from "@/lib/candidate/candidateSyncService";
import { invalidateInitializeCacheForUser } from "@/lib/journey/initializeCache";
import {
  computeF4VisibilityFlags,
  ensureF4ApplicantProjection,
  type F4VisibilityProjection,
} from "@/lib/journey/f4ApplicantProjection";
import { reconcilePerApplicantStepsForRosterChange } from "@/lib/journey/reconcilePerApplicantSteps";
import { buildApplicantRoster } from "@/app/components/journey-engine/journeyHelpers";
import {
  validateAndNormalizeDerivatives,
  type DerivativeInput,
} from "@/lib/candidate/derivatives";
import type { CandidateProfile } from "@/types/candidate";
import type {
  ApplicantRelation,
  JourneyApplicant,
  JourneyApplicantStatus,
} from "@/types/applicant";

type DerivativeUpsertPayload = {
  action: "upsert";
  candidateId: string;
  derivativeId?: string;
  derivative: Omit<JourneyApplicant, "id" | "removed"> & { removed?: boolean };
};

type DerivativeRemovePayload = {
  action: "remove";
  candidateId: string;
  derivativeId: string;
  reason: string;
};

type DerivativeBatchPayload = {
  action?: "sync";
  candidateId: string;
  derivatives: DerivativeInput[];
  journeyId?: string | null;
};

type DerivativeRequest =
  | DerivativeUpsertPayload
  | DerivativeRemovePayload
  | DerivativeBatchPayload;

const ALLOWED_DERIVATIVE_RELATIONS: ReadonlyArray<ApplicantRelation> = ["Spouse", "Child"];
const ALLOWED_UPSERT_STATUSES: ReadonlyArray<JourneyApplicantStatus> = [
  "active",
  "joining_later",
];
const MAX_CAS_RETRIES = 3;

function isF4Candidate(candidate: CandidateProfile): boolean {
  const category = (
    candidate.visaCategory || getVisaCategoryForRelation(candidate.relation)
  )
    .toUpperCase()
    .replace(/\s+/g, "");
  return category === "F-4" || category === "F4";
}

function validateUpsertDerivative(
  payload: DerivativeUpsertPayload["derivative"],
  existingDerivatives: JourneyApplicant[],
  editingDerivativeId?: string
): string | null {
  if (!ALLOWED_DERIVATIVE_RELATIONS.includes(payload.relation)) {
    return "Derivative relation must be Spouse or Child.";
  }
  if (!ALLOWED_UPSERT_STATUSES.includes(payload.status)) {
    return "Derivative status on upsert must be active or joining_later. Use action=remove to remove.";
  }
  if (!payload.fullName || !payload.fullName.trim()) {
    return "Derivative full name is required.";
  }
  if (payload.relation === "Child" && payload.isMarried === true) {
    return "F-4 derivative children must be unmarried.";
  }

  // Enforce at most one non-removed spouse for this candidate
  if (payload.relation === "Spouse") {
    const otherSpouse = existingDerivatives.find(
      (d) =>
        d.id !== editingDerivativeId &&
        d.relation === "Spouse" &&
        !d.removed &&
        d.status !== "removed"
    );
    if (otherSpouse) {
      return "Only one derivative spouse is permitted per F-4 petition.";
    }
  }

  // Validate formsFilledBy against applicants on this same candidate journey
  if (payload.formsFilledBy && payload.formsFilledBy !== "principal") {
    const validFillerIds = new Set(
      existingDerivatives
        .filter((d) => !d.removed && d.status !== "removed")
        .map((d) => d.id)
    );
    if (editingDerivativeId) {
      validFillerIds.add(editingDerivativeId);
    }
    if (!validFillerIds.has(payload.formsFilledBy)) {
      return "formsFilledBy must reference the principal or an active/joining_later derivative on this journey.";
    }
  }

  return null;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const sessionGuard = await requireActiveSession(supabase, request);
    if (!sessionGuard.ok) return sessionGuard.response;
    const { user } = sessionGuard.context;

    const body = (await request.json().catch(() => null)) as DerivativeRequest | null;
    if (!body || typeof body !== "object" || !body.candidateId) {
      return NextResponse.json(
        { error: "candidateId and action are required." },
        { status: 400 }
      );
    }

    let savedCandidate: CandidateProfile | null = null;
    let savedRoster: CandidateProfile[] = [];
    let batchWarnings: string[] = [];
    let resolvedJourneyKey = "";

    // Compare-and-swap on updated_at so concurrent sibling/derivative edits never silently overwrite
    for (let attempt = 0; attempt < MAX_CAS_RETRIES; attempt++) {
      const { data: profileRow, error: loadErr } = await supabaseAdmin
        .from("user_profiles")
        .select("profile_details, updated_at")
        .eq("id", user.id)
        .single();

      if (loadErr || !profileRow) {
        return NextResponse.json(
          { error: "User profile not found." },
          { status: 404 }
        );
      }

      const profileDetails = ((profileRow.profile_details as Record<string, unknown>) || {}) as Record<string, unknown>;
      const roster: CandidateProfile[] = Array.isArray(profileDetails.candidates)
        ? ([...(profileDetails.candidates as CandidateProfile[])])
        : [];

      const candidateIndex = roster.findIndex((c) => c.id === body.candidateId);
      if (candidateIndex === -1) {
        return NextResponse.json(
          { error: "Candidate not found in user roster." },
          { status: 404 }
        );
      }

      const targetCandidate = roster[candidateIndex];
      if (!isF4Candidate(targetCandidate)) {
        return NextResponse.json(
          { error: "Derivatives are only supported on F-4 sibling journeys." },
          { status: 400 }
        );
      }

      const journeyKey = getJourneyKeyForCandidate(targetCandidate);
      if (!journeyKey) {
        return NextResponse.json(
          { error: "Could not resolve journey key for candidate." },
          { status: 400 }
        );
      }
      resolvedJourneyKey = journeyKey;

      const existingDerivatives: JourneyApplicant[] = Array.isArray(
        targetCandidate.derivatives
      )
        ? [...targetCandidate.derivatives]
        : [];

      let nextDerivatives: JourneyApplicant[];

      if ("action" in body && body.action === "upsert") {
        const validationError = validateUpsertDerivative(
          body.derivative,
          existingDerivatives,
          body.derivativeId
        );
        if (validationError) {
          return NextResponse.json({ error: validationError }, { status: 400 });
        }

        const existingIndex = body.derivativeId
          ? existingDerivatives.findIndex((d) => d.id === body.derivativeId)
          : -1;

        if (body.derivativeId && existingIndex === -1) {
          return NextResponse.json(
            { error: "Derivative not found for update." },
            { status: 404 }
          );
        }

        const assignedId =
          existingIndex >= 0
            ? existingDerivatives[existingIndex].id
            : `drv-${crypto.randomUUID()}`;

        const nextEntry: JourneyApplicant = {
          id: assignedId,
          relation: body.derivative.relation,
          fullName: body.derivative.fullName.trim(),
          dateOfBirth: body.derivative.dateOfBirth || undefined,
          isMarried: body.derivative.isMarried,
          ...(body.derivative.hasArrestRecord === true ? { hasArrestRecord: true } : {}),
          formsFilledBy: body.derivative.formsFilledBy || "principal",
          status: body.derivative.status,
          statusReason: body.derivative.statusReason,
          removed: false,
        };

        nextDerivatives = [...existingDerivatives];
        if (existingIndex >= 0) {
          nextDerivatives[existingIndex] = nextEntry;
        } else {
          nextDerivatives.push(nextEntry);
        }
      } else if ("action" in body && body.action === "remove") {
        if (!body.derivativeId) {
          return NextResponse.json(
            { error: "derivativeId is required for remove." },
            { status: 400 }
          );
        }
        const reason = typeof body.reason === "string" ? body.reason.trim() : "";
        if (!reason) {
          return NextResponse.json(
            { error: "A removal reason is required." },
            { status: 400 }
          );
        }

        const idx = existingDerivatives.findIndex((d) => d.id === body.derivativeId);
        if (idx === -1) {
          return NextResponse.json(
            { error: "Derivative not found." },
            { status: 404 }
          );
        }

        nextDerivatives = [...existingDerivatives];
        nextDerivatives[idx] = {
          ...nextDerivatives[idx],
          status: "removed",
          removed: true,
          statusReason: reason,
        };
      } else if ("derivatives" in body && Array.isArray(body.derivatives)) {
        const validation = validateAndNormalizeDerivatives(body.derivatives);
        if (!validation.valid) {
          return NextResponse.json(
            { error: validation.errors[0] || "Invalid derivative roster." },
            { status: 400 }
          );
        }
        nextDerivatives = validation.derivatives;
        batchWarnings = validation.warnings;
      } else {
        return NextResponse.json(
          { error: "Unsupported derivative action." },
          { status: 400 }
        );
      }

      const updatedCandidate: CandidateProfile = {
        ...targetCandidate,
        derivatives: nextDerivatives,
      };
      roster[candidateIndex] = updatedCandidate;

      const now = new Date().toISOString();
      const nextProfileDetails = {
        ...profileDetails,
        candidates: roster,
      };

      const { data: casRow, error: updateErr } = await supabaseAdmin
        .from("user_profiles")
        .update({ profile_details: nextProfileDetails, updated_at: now })
        .eq("id", user.id)
        .eq("updated_at", profileRow.updated_at)
        .select("id")
        .maybeSingle();

      if (updateErr) {
        return NextResponse.json(
          { error: updateErr.message },
          { status: 500 }
        );
      }

      if (casRow) {
        savedCandidate = updatedCandidate;
        savedRoster = roster;
        break;
      }
      // Concurrent modification detected; retry CAS loop
    }

    if (!savedCandidate) {
      return NextResponse.json(
        { error: "Concurrent profile update detected. Please retry." },
        { status: 409 }
      );
    }

    // Recompute F-4 case_data visibility flags & reconcile completed per_applicant steps
    let projection: F4VisibilityProjection | null = null;
    try {
      const byType = await supabaseAdmin
        .from("journeys")
        .select("id")
        .eq("user_id", user.id)
        .eq("journey_type", resolvedJourneyKey)
        .maybeSingle();

      if (byType.error) throw new Error(byType.error.message);
      let journeyRow = byType.data;

      if (!journeyRow?.id && "journeyId" in body && typeof body.journeyId === "string" && body.journeyId.trim()) {
        const byId = await supabaseAdmin
          .from("journeys")
          .select("id")
          .eq("id", body.journeyId.trim())
          .eq("user_id", user.id)
          .maybeSingle();
        if (byId.error) throw new Error(byId.error.message);
        journeyRow = byId.data;
      }

      if (journeyRow?.id) {
        projection = await ensureF4ApplicantProjection(
          journeyRow.id,
          savedCandidate,
          { supabase: supabaseAdmin, user }
        );

        const rosterApplicants = buildApplicantRoster(savedCandidate);
        await reconcilePerApplicantStepsForRosterChange(
          journeyRow.id,
          rosterApplicants,
          supabaseAdmin
        );
      }
    } catch (syncErr) {
      console.error("[derivatives] Projection/step reconciliation failed:", syncErr);
      invalidateInitializeCacheForUser(user.id, resolvedJourneyKey);
      return NextResponse.json(
        {
          error:
            "Derivative saved to roster, but journey visibility/progress sync failed. Retry this request or reload your journey.",
          projectionSyncFailed: true,
          candidate: savedCandidate,
          derivatives: savedCandidate.derivatives ?? [],
        },
        { status: 500 }
      );
    }

    invalidateInitializeCacheForUser(user.id, resolvedJourneyKey);
    const activeApplicants = buildApplicantRoster(savedCandidate);
    const resolvedFlags = projection ?? computeF4VisibilityFlags(activeApplicants);

    return NextResponse.json({
      success: true,
      candidates: savedRoster,
      candidate: savedCandidate,
      derivatives: savedCandidate.derivatives ?? [],
      activeApplicants,
      flags: resolvedFlags,
      warnings: batchWarnings,
      projection: resolvedFlags,
    });
  } catch (error: unknown) {
    console.error("[api/candidate/derivatives] Error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    );
  }
}
