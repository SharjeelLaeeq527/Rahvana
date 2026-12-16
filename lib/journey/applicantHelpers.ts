import type { CandidateProfile } from "@/types/candidate";
import type {
  ApplicantStepState,
  ApplicantStepStatus,
  ApplicantVisibleWhen,
  JourneyApplicant,
} from "@/types/applicant";
import { getStepApplicantRules } from "@/lib/journey/applicantScope";

export const PRINCIPAL_APPLICANT_ID = "principal";
export const APPLICANT_STEP_STATUSES: ReadonlyArray<ApplicantStepStatus> = [
  "todo",
  "done",
  "joining_later",
];

export function isF4JourneyType(journeyType?: string | null): boolean {
  if (!journeyType) return false;
  const normalized = journeyType.toLowerCase().trim();
  return normalized === "f4" || normalized === "f-4" || normalized.startsWith("f4_");
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/;

/**
 * Completed years of age on `now` (UTC). Returns null for a missing/invalid DOB
 * (including impossible dates like 2010-02-30) or a DOB in the future.
 * Plain age only — never CSPA age.
 */
export function calculateUtcAge(
  dateOfBirth: string | null | undefined,
  now: Date = new Date()
): number | null {
  if (!dateOfBirth || typeof dateOfBirth !== "string") return null;
  const m = ISO_DATE_RE.exec(dateOfBirth.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const dob = new Date(Date.UTC(year, month - 1, day));
  if (
    dob.getUTCFullYear() !== year ||
    dob.getUTCMonth() !== month - 1 ||
    dob.getUTCDate() !== day
  ) {
    return null; // rolled over: not a real calendar date
  }
  const nowY = now.getUTCFullYear();
  const nowM = now.getUTCMonth();
  const nowD = now.getUTCDate();
  let age = nowY - year;
  if (nowM < month - 1 || (nowM === month - 1 && nowD < day)) age -= 1;
  return age >= 0 ? age : null;
}

function isRemoved(a: JourneyApplicant): boolean {
  return a.removed === true || a.status === "removed";
}

/**
 * [principal, ...derivatives] for one F-4 sibling candidate. The principal is
 * synthesized from the candidate (stable id "principal"); removed derivatives are
 * excluded. Never includes other sibling candidates.
 */
export function buildApplicantRoster(
  candidate: CandidateProfile | null | undefined
): JourneyApplicant[] {
  if (!candidate) return [];
  const principal: JourneyApplicant = {
    id: PRINCIPAL_APPLICANT_ID,
    relation: "Principal",
    fullName: candidate.fullName || candidate.label || "",
    dateOfBirth: candidate.dateOfBirth,
    status: "active",
    removed: false,
  };
  const derivatives = Array.isArray(candidate.derivatives)
    ? candidate.derivatives.filter((d) => d && d.id && !isRemoved(d))
    : [];
  return [principal, ...derivatives];
}

/** True when the applicant satisfies every key present in the rule. */
export function applicantMatchesRule(
  applicant: JourneyApplicant,
  rule: ApplicantVisibleWhen | undefined,
  now: Date = new Date()
): boolean {
  if (isRemoved(applicant)) return false;
  const allowedStatuses = rule?.status?.length ? rule.status : ["active", "joining_later"];
  if (!allowedStatuses.includes(applicant.status as "active" | "joining_later")) return false;
  if (rule?.relation?.length && !rule.relation.includes(applicant.relation)) return false;
  if (typeof rule?.minAge === "number" && !skipsAgeRule(applicant, rule)) {
    const age = calculateUtcAge(applicant.dateOfBirth, now);
    if (age === null || age < rule.minAge) return false;
  }
  // Per-person facts (e.g. this person's own interview outcome). Checked only when the
  // caller attached facts (attachApplicantFacts); a person with no recorded value for a
  // required key is not on the step yet.
  if (rule?.facts && applicant.facts) {
    for (const [key, allowed] of Object.entries(rule.facts)) {
      if (!allowed.includes(applicant.facts[key])) return false;
    }
  }
  return true;
}

/** True when an arrest record lifts this rule's minimum age for the applicant. */
function skipsAgeRule(
  applicant: JourneyApplicant,
  rule: ApplicantVisibleWhen | undefined
): boolean {
  return rule?.anyAgeIfArrested === true && applicant.hasArrestRecord === true;
}

/**
 * Applicants that receive a sub-task on this step. Case-scoped steps return [].
 * Order is roster order (principal first).
 */
export function getApplicantsForStep(
  step: Parameters<typeof getStepApplicantRules>[0],
  applicants: JourneyApplicant[],
  now: Date = new Date()
): JourneyApplicant[] {
  const { scope, applicantVisibleWhen } = getStepApplicantRules(step);
  if (scope !== "per_applicant") return [];
  return applicants.filter((a) => applicantMatchesRule(a, applicantVisibleWhen, now));
}

/**
 * People a minAge rule could not evaluate because their DOB is missing/invalid.
 * Show these as a roster data warning; they get no sub-task.
 */
export function getApplicantsMissingDobForStep(
  step: Parameters<typeof getStepApplicantRules>[0],
  applicants: JourneyApplicant[]
): JourneyApplicant[] {
  const { scope, applicantVisibleWhen } = getStepApplicantRules(step);
  if (scope !== "per_applicant" || typeof applicantVisibleWhen?.minAge !== "number") return [];
  const ruleWithoutAge: ApplicantVisibleWhen = { ...applicantVisibleWhen, minAge: undefined };
  return applicants.filter(
    (a) =>
      applicantMatchesRule(a, ruleWithoutAge) &&
      !skipsAgeRule(a, applicantVisibleWhen) &&
      calculateUtcAge(a.dateOfBirth) === null
  );
}

/**
 * Absent entry -> "todo". The main applicant (sibling) can never be joining later: an old
 * saved "joining_later" for them (written before the server refused it) reads as "todo".
 */
export function getApplicantStepState(
  progress: Record<string, ApplicantStepState> | undefined | null,
  applicantId: string
): ApplicantStepState {
  const entry = progress?.[applicantId];
  if (entry && APPLICANT_STEP_STATUSES.includes(entry.status)) {
    if (applicantId === PRINCIPAL_APPLICANT_ID && entry.status === "joining_later") {
      return { status: "todo", completedAt: null };
    }
    return entry;
  }
  return { status: "todo", completedAt: null };
}

export interface StepApplicantProgress {
  /** Counted applicants whose step status is "done". */
  done: number;
  /** Denominator: matching, roster-active, not step-joining_later. */
  counted: number;
  /** counted - done */
  todo: number;
  /** Matching people excluded because roster or step status is joining_later. */
  joiningLater: number;
  /**
   * Everyone counted is done. When nobody is counted but someone is joining later,
   * there is nothing left to do now, so the step is complete too (otherwise it could
   * never be finished). A step with no matching people at all never completes.
   */
  isComplete: boolean;
  /** round(done / counted * 100); 100 when only joining-later people match, else 0 when counted is 0. */
  pct: number;
}

/**
 * Aggregate for a per_applicant parent. `stepMetadata` is the parent's metadata
 * (or any object with an `applicants` map). Case-scoped steps return all zeros.
 */
export function getStepApplicantProgress(
  step: Parameters<typeof getStepApplicantRules>[0],
  stepMetadata: { applicants?: Record<string, ApplicantStepState> } | null | undefined,
  applicants: JourneyApplicant[],
  now: Date = new Date()
): StepApplicantProgress {
  const recipients = getApplicantsForStep(step, applicants, now);
  const progress = stepMetadata?.applicants;
  let done = 0;
  let counted = 0;
  let joiningLater = 0;

  for (const person of recipients) {
    const state = getApplicantStepState(progress, person.id);
    if (person.status === "joining_later" || state.status === "joining_later") {
      joiningLater += 1;
      continue;
    }
    if (person.status !== "active") continue;
    counted += 1;
    if (state.status === "done") done += 1;
  }

  return {
    done,
    counted,
    todo: counted - done,
    joiningLater,
    isComplete: counted > 0 ? done === counted : joiningLater > 0,
    pct: counted > 0 ? Math.round((done / counted) * 100) : joiningLater > 0 ? 100 : 0,
  };
}

/**
 * Next counted applicant still "todo" on this step, starting after `afterApplicantId`
 * (wraps around). Null when nobody is left.
 */
export function getNextTodoApplicantForStep(
  step: Parameters<typeof getStepApplicantRules>[0],
  stepMetadata: { applicants?: Record<string, ApplicantStepState> } | null | undefined,
  applicants: JourneyApplicant[],
  afterApplicantId?: string | null
): JourneyApplicant | null {
  const recipients = getApplicantsForStep(step, applicants).filter((p) => {
    if (p.status !== "active") return false;
    return getApplicantStepState(stepMetadata?.applicants, p.id).status === "todo";
  });
  if (recipients.length === 0) return null;
  if (!afterApplicantId) return recipients[0];
  const ordered = getApplicantsForStep(step, applicants);
  const start = ordered.findIndex((p) => p.id === afterApplicantId);
  for (let i = 1; i <= ordered.length; i++) {
    const candidate = ordered[(start + i + ordered.length) % ordered.length];
    if (candidate && recipients.some((r) => r.id === candidate.id)) return candidate;
  }
  return null;
}

export interface ApplicantAvatarPalette {
  /** Soft pastel classes for light card backgrounds */
  light: string;
  /** Rich solid fill + white text for dark/tinted module backgrounds */
  solid: string;
}

const APPLICANT_AVATAR_PALETTES: ApplicantAvatarPalette[] = [
  {
    light: "border-teal-300 bg-teal-100 text-teal-800",
    solid: "bg-teal-600 text-white",
  },
  {
    light: "border-indigo-300 bg-indigo-100 text-indigo-800",
    solid: "bg-indigo-600 text-white",
  },
  {
    light: "border-rose-300 bg-rose-100 text-rose-800",
    solid: "bg-rose-600 text-white",
  },
  {
    light: "border-amber-300 bg-amber-100 text-amber-800",
    solid: "bg-amber-600 text-white",
  },
  {
    light: "border-violet-300 bg-violet-100 text-violet-800",
    solid: "bg-violet-600 text-white",
  },
  {
    light: "border-sky-300 bg-sky-100 text-sky-800",
    solid: "bg-sky-600 text-white",
  },
  {
    light: "border-emerald-300 bg-emerald-100 text-emerald-800",
    solid: "bg-emerald-600 text-white",
  },
  {
    light: "border-fuchsia-300 bg-fuchsia-100 text-fuchsia-800",
    solid: "bg-fuchsia-600 text-white",
  },
];

export function getApplicantAvatarPalette(index: number): ApplicantAvatarPalette {
  return APPLICANT_AVATAR_PALETTES[Math.abs(index) % APPLICANT_AVATAR_PALETTES.length];
}

export function getApplicantInitials(fullName?: string | null, relation?: string | null): string {
  return (fullName || relation || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}
