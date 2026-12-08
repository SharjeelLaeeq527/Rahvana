// Rahvana/lib/journey/f4ApplicantProjection.ts
import type { CandidateProfile } from "@/types/candidate";
import type { JourneyApplicant } from "@/types/applicant";
import * as db from "@/lib/journey/data-access";
import {
  buildApplicantRoster,
  calculateUtcAge,
} from "@/app/components/journey-engine/journeyHelpers";

export interface F4VisibilityProjection {
  has_derivative_spouse: boolean;
  has_derivative_children: boolean;
  derivative_count: number;
  has_applicant_age_16_plus: boolean;
}

export function isF4JourneyType(journeyType?: string | null): boolean {
  if (!journeyType) return false;
  const normalized = journeyType.toLowerCase().trim();
  return normalized === "f4" || normalized === "f-4" || normalized.startsWith("f4_");
}

/**
 * Computes case-level visibility flags for F-4 visible_when rules.
 * - Excludes removed derivatives from all counts/flags.
 * - Only active non-removed derivatives satisfy spouse/child task visibility so
 *   a parent whose only derivative is "joining_later" does not stay blocked with 0 active tasks.
 * - Uses UTC age >= 16 (never CSPA) and ignores missing/invalid DOBs.
 */
export function computeF4VisibilityFlags(
  applicants: JourneyApplicant[],
  now: Date = new Date()
): F4VisibilityProjection {
  const nonRemovedDerivatives = applicants.filter(
    (a) => a.relation !== "Principal" && !a.removed && a.status !== "removed"
  );
  const activeDerivatives = nonRemovedDerivatives.filter(
    (a) => a.status === "active"
  );

  const has_derivative_spouse = activeDerivatives.some(
    (a) => a.relation === "Spouse"
  );
  const has_derivative_children = activeDerivatives.some(
    (a) => a.relation === "Child"
  );
  const derivative_count = nonRemovedDerivatives.length;

  const has_applicant_age_16_plus = applicants.some((a) => {
    if (a.removed || a.status !== "active") return false;
    const age = calculateUtcAge(a.dateOfBirth, now);
    return age !== null && age >= 16;
  });

  return {
    has_derivative_spouse,
    has_derivative_children,
    derivative_count,
    has_applicant_age_16_plus,
  };
}

export async function ensureF4ApplicantProjection(
  journeyId: string,
  candidate: CandidateProfile,
  client?: { supabase: any; user: any }
): Promise<F4VisibilityProjection> {
  const applicants = buildApplicantRoster(candidate);
  const flags = computeF4VisibilityFlags(applicants);

  const entries: Array<
    [keyof F4VisibilityProjection, boolean | number, "boolean" | "number"]
  > = [
    ["has_derivative_spouse", flags.has_derivative_spouse, "boolean"],
    ["has_derivative_children", flags.has_derivative_children, "boolean"],
    ["derivative_count", flags.derivative_count, "number"],
    ["has_applicant_age_16_plus", flags.has_applicant_age_16_plus, "boolean"],
  ];

  // upsertCaseDataDB(journeyId, dataKey, caseDataInput, client)
  await Promise.all(
    entries.map(([key, value, dataType]) =>
      db.upsertCaseDataDB(
        journeyId,
        key,
        {
          data_key: key,
          data_value: value,
          data_type: dataType,
          source: "system_calculated",
        },
        client
      )
    )
  );

  return flags;
}

export function buildVirtualF4ProjectionCaseData(candidate: CandidateProfile) {
  const applicants = buildApplicantRoster(candidate);
  const flags = computeF4VisibilityFlags(applicants);
  const now = new Date().toISOString();

  return Object.entries(flags).map(([data_key, data_value]) => ({
    id: `virtual_${data_key}`,
    journey_id: null,
    data_key,
    data_value,
    data_type: typeof data_value === "number" ? "number" : "boolean",
    source: "system_calculated",
    updated_at: now,
  }));
}
