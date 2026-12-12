import { randomUUID } from "crypto";
import type { CandidateProfile } from "@/types/candidate";
import type { ApplicantRelation, JourneyApplicant, JourneyApplicantStatus } from "@/types/applicant";

export interface DerivativeInput {
  id?: string;
  relation: "Spouse" | "Child";
  fullName: string;
  dateOfBirth?: string;
  formsFilledBy?: string;
  status?: JourneyApplicantStatus;
  isMarried?: boolean;
  hasArrestRecord?: boolean;
  maritalStatus?: string;
  notes?: string;
}

export interface DerivativeCaseFlags {
  has_derivative_spouse: boolean;
  has_derivative_children: boolean;
  derivative_count: number;
  has_applicant_age_16_plus: boolean;
  has_applicant_needing_pcc: boolean;
}

export interface DerivativeValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  derivatives: JourneyApplicant[];
  flags: DerivativeCaseFlags;
}

const VALID_STATUSES: ReadonlySet<JourneyApplicantStatus> = new Set([
  "active",
  "joining_later",
  "removed",
]);

function computeAgeYears(dateOfBirth?: string, now: Date = new Date()): number | null {
  if (!dateOfBirth || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) return null;
  const birth = new Date(`${dateOfBirth}T00:00:00Z`);
  if (Number.isNaN(birth.getTime())) return null;
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  const m = now.getUTCMonth() - birth.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < birth.getUTCDate())) {
    age--;
  }
  return age;
}

function generateDerivativeUuid(): string {
  const webCrypto = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (webCrypto && typeof webCrypto.randomUUID === "function") {
    return webCrypto.randomUUID();
  }
  if (webCrypto && typeof webCrypto.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    webCrypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  if (typeof randomUUID === "function") {
    return randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function makeDerivativeId(existingId?: string): string {
  if (existingId && /^drv-[a-zA-Z0-9_-]{4,64}$/.test(existingId.trim())) {
    return existingId.trim();
  }
  return `drv-${generateDerivativeUuid()}`;
}

/**
 * Validates and normalizes F-4 derivative entries:
 * - Only one non-removed Spouse is allowed per sibling case.
 * - Unmarried children only: a non-removed Child marked "married" is rejected.
 * - Children 21 or older produce a non-blocking CSPA age-out warning.
 */
export function validateAndNormalizeDerivatives(
  inputs: ReadonlyArray<DerivativeInput>,
  now: Date = new Date()
): DerivativeValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const normalized: JourneyApplicant[] = [];

  let activeSpouseCount = 0;

  for (let i = 0; i < inputs.length; i++) {
    const item = inputs[i];
    const relation: ApplicantRelation = item.relation === "Spouse" ? "Spouse" : "Child";
    const status: JourneyApplicantStatus =
      item.status && VALID_STATUSES.has(item.status) ? item.status : "active";
    const fullName = typeof item.fullName === "string" ? item.fullName.trim().slice(0, 200) : "";
    const dateOfBirth =
      typeof item.dateOfBirth === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item.dateOfBirth.trim())
        ? item.dateOfBirth.trim()
        : undefined;
    const maritalStatus =
      typeof item.maritalStatus === "string" ? item.maritalStatus.trim().toLowerCase() : undefined;
    const notes = typeof item.notes === "string" ? item.notes.trim().slice(0, 300) : undefined;
    const formsFilledBy =
      typeof item.formsFilledBy === "string" && item.formsFilledBy.trim()
        ? item.formsFilledBy.trim()
        : undefined;

    if (!fullName && status !== "removed") {
      errors.push(`Derivative #${i + 1}: full name is required.`);
    }

    if (item.relation !== "Spouse" && item.relation !== "Child") {
      errors.push(`Derivative #${i + 1}: relation must be Spouse or Child.`);
    }

    if (status !== "removed") {
      if (relation === "Spouse") {
        activeSpouseCount++;
      }

      if (relation === "Child" && (item.isMarried === true || maritalStatus === "married")) {
        errors.push(
          `${fullName || `Child #${i + 1}`} cannot remain an active F-4 derivative while married; mark them as removed. If the marriage legally ends before the visa is issued, they may qualify again (get legal advice).`
        );
      }

      if (relation === "Child" && dateOfBirth) {
        const age = computeAgeYears(dateOfBirth, now);
        if (age !== null && age >= 21) {
          warnings.push(
            `${fullName || `Child #${i + 1}`} is currently ${age} years old. They may still qualify if their CSPA age is under 21: use the Child Age Watch (CSPA) step to check before relying on it.`
          );
        }
      }
    }

    normalized.push({
      removed: status === "removed",
      id: makeDerivativeId(item.id),
      relation,
      fullName: fullName || (relation === "Spouse" ? "Spouse" : "Child"),
      ...(dateOfBirth ? { dateOfBirth } : {}),
      ...(item.isMarried !== undefined ? { isMarried: item.isMarried } : maritalStatus === "married" ? { isMarried: true } : {}),
      ...(item.hasArrestRecord === true ? { hasArrestRecord: true } : {}),
      ...(formsFilledBy ? { formsFilledBy } : {}),
      status,
      ...(notes ? { statusReason: notes } : {}),
    });
  }

  if (activeSpouseCount > 1) {
    errors.push("Only one active or joining-later spouse can be listed on an F-4 case.");
  }

  const flags = deriveDerivativeCaseFlags(normalized, now);

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    derivatives: normalized,
    flags,
  };
}

export function deriveDerivativeCaseFlags(
  derivatives: ReadonlyArray<JourneyApplicant> = [],
  now: Date = new Date(),
  principalDateOfBirth?: string
): DerivativeCaseFlags {
  const nonRemoved = derivatives.filter((d) => d.status !== "removed");
  const principalAge = computeAgeYears(principalDateOfBirth, now);
  const principalIs16Plus = principalAge === null ? true : principalAge >= 16;
  const anyDerivative16Plus = nonRemoved.some((d) => {
    const age = computeAgeYears(d.dateOfBirth, now);
    return age !== null && age >= 16;
  });
  const has_applicant_age_16_plus = principalIs16Plus || anyDerivative16Plus;
  return {
    has_derivative_spouse: nonRemoved.some((d) => d.relation === "Spouse"),
    has_derivative_children: nonRemoved.some((d) => d.relation === "Child"),
    derivative_count: nonRemoved.length,
    has_applicant_age_16_plus,
    has_applicant_needing_pcc:
      has_applicant_age_16_plus || nonRemoved.some((d) => d.hasArrestRecord === true),
  };
}

export function buildApplicantsForCandidate(
  candidate?: Pick<CandidateProfile, "fullName" | "label" | "dateOfBirth" | "derivatives"> | null,
  fallbackDerivatives?: ReadonlyArray<JourneyApplicant>
): JourneyApplicant[] {
  const principal: JourneyApplicant = {
    removed: false,
    id: "principal",
    relation: "Principal",
    fullName: candidate?.fullName || candidate?.label || "Principal Sibling",
    ...(candidate?.dateOfBirth ? { dateOfBirth: candidate.dateOfBirth } : {}),
    status: "active",
  };
  const derivatives =
    candidate?.derivatives && candidate.derivatives.length > 0
      ? candidate.derivatives
      : fallbackDerivatives || [];

  return [principal, ...derivatives];
}
