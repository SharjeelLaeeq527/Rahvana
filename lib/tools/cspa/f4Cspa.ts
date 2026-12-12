import {
  ageBetween,
  birthdayAt,
  formatDate,
  parseIsoDate,
  toIsoDate,
  type CspaAge,
  type CspaCheck,
} from "./ageOut";

export interface F4CspaInput {
  dateOfBirth: string;
  maritalStatus: "never_married" | "married" | "previously_married";
  /** I-130 Received / Priority Date (YYYY-MM-DD) */
  priorityDate?: string | null;
  /** I-130 Approval Date (YYYY-MM-DD) */
  i130ApprovalDate?: string | null;
  /**
   * Date the visa became available for Final Action (Chart A): the later of the first day
   * of the Visa Bulletin month in which Chart A became current or the I-130 Approval Date.
   */
  visaAvailableDate?: string | null;
  /** Date applicant sought to acquire LPR status (e.g. DS-260 submitted / IV fee paid). */
  soughtToAcquireDate?: string | null;
}

export type F4CspaStatus =
  | "protected"
  | "at_risk"
  | "aged_out"
  | "not_a_child"
  | "pending_dates"
  | "needs_review"
  | "invalid";

export interface F4CspaResult {
  status: F4CspaStatus;
  headline: string;
  body: string;
  ageToday: CspaAge | null;
  twentyFirstBirthday: string | null;
  pendingDays: number | null;
  pendingDuration: CspaAge | null;
  /** Latest biological date on which (biological age - pending time) remains under 21. */
  effectiveAgeOutDate: string | null;
  biologicalAgeAtAvailability: CspaAge | null;
  cspaAgeAtAvailability: CspaAge | null;
  soughtToAcquireDeadline: string | null;
  checks: CspaCheck[];
  errors: string[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

function addUtcDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

function addUtcYears(date: Date, years: number): Date {
  return birthdayAt(date, years);
}

function diffDays(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / DAY_MS);
}

/**
 * Computes F-4 preference-category CSPA eligibility under INA 203(h):
 *   CSPA Age = (Biological Age on Visa Availability Date) - (I-130 Pending Time)
 *   Plus: child must remain unmarried and seek to acquire within 1 year of availability.
 */
export function calculateF4Cspa(input: F4CspaInput, todayIso?: string): F4CspaResult {
  const today = parseIsoDate(todayIso ?? toIsoDate(new Date()))!;
  const dob = parseIsoDate(input.dateOfBirth);

  if (!dob) {
    return {
      status: "invalid",
      headline: "Enter the child's date of birth",
      body: "A valid date of birth (YYYY-MM-DD) is needed to check F-4 CSPA age protection.",
      ageToday: null,
      twentyFirstBirthday: null,
      pendingDays: null,
      pendingDuration: null,
      effectiveAgeOutDate: null,
      biologicalAgeAtAvailability: null,
      cspaAgeAtAvailability: null,
      soughtToAcquireDeadline: null,
      checks: [],
      errors: ["Enter a valid date of birth."],
    };
  }

  if (dob > today) {
    return {
      status: "invalid",
      headline: "Check the date of birth",
      body: "Date of birth cannot be in the future.",
      ageToday: null,
      twentyFirstBirthday: null,
      pendingDays: null,
      pendingDuration: null,
      effectiveAgeOutDate: null,
      biologicalAgeAtAvailability: null,
      cspaAgeAtAvailability: null,
      soughtToAcquireDeadline: null,
      checks: [],
      errors: ["Date of birth cannot be in the future."],
    };
  }

  const twentyFirst = birthdayAt(dob, 21);
  const twentyFirstIso = toIsoDate(twentyFirst);
  const ageToday = ageBetween(dob, today);
  const checks: CspaCheck[] = [];

  if (input.maritalStatus === "married") {
    return {
      status: "not_a_child",
      headline: "A married child does not qualify as an F-4 derivative",
      body: "To immigrate as a derivative child on an F-4 sibling petition, the child must remain unmarried until admitted to the United States. CSPA does not waive marriage.",
      ageToday,
      twentyFirstBirthday: twentyFirstIso,
      pendingDays: null,
      pendingDuration: null,
      effectiveAgeOutDate: null,
      biologicalAgeAtAvailability: null,
      cspaAgeAtAvailability: null,
      soughtToAcquireDeadline: null,
      checks: [
        {
          id: "marital_disqualified",
          state: "problem",
          text: "Derivative child is married, so they cannot immigrate as an F-4 derivative while married. If the marriage legally ends before visa issuance, they may qualify again if their CSPA age is still under 21; get legal advice.",
        },
      ],
      errors: [],
    };
  }

  if (input.maritalStatus === "previously_married") {
    return {
      status: "needs_review",
      headline: "Previously married child needs legal review",
      body: "If the child married after the F-4 petition was filed and later divorced, derivative eligibility requires review by a qualified U.S. immigration attorney.",
      ageToday,
      twentyFirstBirthday: twentyFirstIso,
      pendingDays: null,
      pendingDuration: null,
      effectiveAgeOutDate: null,
      biologicalAgeAtAvailability: null,
      cspaAgeAtAvailability: null,
      soughtToAcquireDeadline: null,
      checks: [
        {
          id: "prev_married_review",
          state: "review",
          text: "Consult an immigration attorney before assuming a previously married child qualifies.",
        },
      ],
      errors: [],
    };
  }

  const pd = parseIsoDate(input.priorityDate);
  const approval = parseIsoDate(input.i130ApprovalDate);

  if (pd && approval && approval < pd) {
    return {
      status: "invalid",
      headline: "Check the I-130 dates",
      body: "I-130 Approval Date cannot be earlier than the I-130 Priority / Filing Date.",
      ageToday,
      twentyFirstBirthday: twentyFirstIso,
      pendingDays: null,
      pendingDuration: null,
      effectiveAgeOutDate: null,
      biologicalAgeAtAvailability: null,
      cspaAgeAtAvailability: null,
      soughtToAcquireDeadline: null,
      checks: [],
      errors: ["I-130 Approval Date cannot be earlier than Priority Date."],
    };
  }

  let pendingDays: number | null = null;
  let pendingDuration: CspaAge | null = null;
  let effectiveAgeOutDate: string | null = null;

  if (pd && approval) {
    pendingDays = diffDays(pd, approval);
    pendingDuration = ageBetween(pd, approval);
    effectiveAgeOutDate = toIsoDate(addUtcDays(twentyFirst, pendingDays));
    checks.push({
      id: "pending_credit",
      state: "info",
      text: `I-130 pending time is ${pendingDays} days (${pendingDuration.years}y ${pendingDuration.months}m ${pendingDuration.days}d). That time is subtracted from the child's age when a visa becomes available.`,
    });
  } else {
    checks.push({
      id: "pending_missing",
      state: "info",
      text: "Enter both the I-130 Priority Date and Approval Date to calculate the exact CSPA pending-time credit.",
    });
  }

  const avail = parseIsoDate(input.visaAvailableDate);

  // Case 1: Visa is NOT yet available (typical during the multi-year F-4 wait)
  if (!avail) {
    if (!effectiveAgeOutDate) {
      return {
        status: "pending_dates",
        headline: `Child turns 21 on ${formatDate(twentyFirstIso)}`,
        body: "Unlike immediate relatives (IR-2), an F-4 child's age does not freeze when the I-130 is filed. Enter the I-130 Priority Date and Approval Date to see the CSPA-extended cutoff date.",
        ageToday,
        twentyFirstBirthday: twentyFirstIso,
        pendingDays,
        pendingDuration,
        effectiveAgeOutDate: null,
        biologicalAgeAtAvailability: null,
        cspaAgeAtAvailability: null,
        soughtToAcquireDeadline: null,
        checks,
        errors: [],
      };
    }

    const effectiveDateObj = parseIsoDate(effectiveAgeOutDate)!;
    const daysLeft = diffDays(today, effectiveDateObj);

    if (daysLeft <= 0) {
      checks.push({
        id: "projected_aged_out",
        state: "problem",
        text: `Even after subtracting ${pendingDays} days of I-130 pending time, the child's CSPA age passed 21 on ${formatDate(effectiveAgeOutDate)} before the visa became available.`,
      });
      return {
        status: "aged_out",
        headline: "Child's CSPA age has passed 21 while waiting",
        body: `Without a visa number available before ${formatDate(effectiveAgeOutDate)}, the child likely aged out of F-4 derivative status. An attorney can confirm whether any exception applies or plan an F-2B petition once the parent becomes an LPR.`,
        ageToday,
        twentyFirstBirthday: twentyFirstIso,
        pendingDays,
        pendingDuration,
        effectiveAgeOutDate,
        biologicalAgeAtAvailability: null,
        cspaAgeAtAvailability: null,
        soughtToAcquireDeadline: null,
        checks,
        errors: [],
      };
    }

    const withinTwoYears = daysLeft <= 730;
    checks.push({
      id: "projected_cutoff",
      state: withinTwoYears ? "review" : "ok",
      text: `CSPA age stays under 21 as long as Final Action Date (Chart A) becomes current before ${formatDate(effectiveAgeOutDate)}.`,
    });

    return {
      status: withinTwoYears ? "at_risk" : "pending_dates",
      headline: withinTwoYears
        ? `CSPA watch: cutoff date is ${formatDate(effectiveAgeOutDate)}`
        : `Protected until ${formatDate(effectiveAgeOutDate)} (if visa becomes current by then)`,
      body: `Because the I-130 was pending for ${pendingDays} days, your child's CSPA age remains under 21 until ${formatDate(effectiveAgeOutDate)}, provided they stay unmarried and the F-4 Final Action Date becomes current before that date.`,
      ageToday,
      twentyFirstBirthday: twentyFirstIso,
      pendingDays,
      pendingDuration,
      effectiveAgeOutDate,
      biologicalAgeAtAvailability: null,
      cspaAgeAtAvailability: null,
      soughtToAcquireDeadline: null,
      checks,
      errors: [],
    };
  }

  // Case 2: Visa availability date is known -> apply INA 203(h) formula directly
  if (pendingDays === null) {
    return {
      status: "invalid",
      headline: "Missing I-130 dates for CSPA calculation",
      body: "Enter both the I-130 Priority Date and Approval Date to compute CSPA age on the visa availability date.",
      ageToday,
      twentyFirstBirthday: twentyFirstIso,
      pendingDays: null,
      pendingDuration: null,
      effectiveAgeOutDate: null,
      biologicalAgeAtAvailability: ageBetween(dob, avail),
      cspaAgeAtAvailability: null,
      soughtToAcquireDeadline: null,
      checks,
      errors: ["Enter both I-130 Priority Date and Approval Date."],
    };
  }

  // Effective date for CSPA age = visaAvailableDate - pendingDays.
  // Child is CSPA under 21 iff (visaAvailableDate - pendingDays) < 21st birthday.
  const effectiveCspaBirthdayTarget = addUtcDays(avail, -pendingDays);
  const biologicalAgeAtAvailability = ageBetween(dob, avail);
  const cspaAgeAtAvailability =
    effectiveCspaBirthdayTarget >= dob
      ? ageBetween(dob, effectiveCspaBirthdayTarget)
      : { years: 0, months: 0, days: 0 };

  const deadlineDate = addUtcYears(avail, 1);
  const soughtToAcquireDeadline = toIsoDate(deadlineDate);

  if (effectiveCspaBirthdayTarget >= twentyFirst) {
    checks.push({
      id: "cspa_over_21",
      state: "problem",
      text: `CSPA age on visa availability date (${formatDate(toIsoDate(avail))}) was ${cspaAgeAtAvailability.years} years, ${cspaAgeAtAvailability.months} months, which is 21 or older.`,
    });
    return {
      status: "aged_out",
      headline: "Child aged out under the F-4 CSPA formula",
      body: `After subtracting ${pendingDays} days of I-130 pending time, the child's CSPA age on ${formatDate(toIsoDate(avail))} was ${cspaAgeAtAvailability.years} years, ${cspaAgeAtAvailability.months} months (21 or older).`,
      ageToday,
      twentyFirstBirthday: twentyFirstIso,
      pendingDays,
      pendingDuration,
      effectiveAgeOutDate,
      biologicalAgeAtAvailability,
      cspaAgeAtAvailability,
      soughtToAcquireDeadline,
      checks,
      errors: [],
    };
  }

  checks.push({
    id: "cspa_under_21",
    state: "ok",
    text: `CSPA age on visa availability date was ${cspaAgeAtAvailability.years} years, ${cspaAgeAtAvailability.months} months (under 21).`,
  });

  // Check 1-year "sought to acquire" requirement
  const sought = parseIsoDate(input.soughtToAcquireDate);
  if (sought) {
    if (sought <= deadlineDate) {
      checks.push({
        id: "sought_on_time",
        state: "ok",
        text: `Sought to acquire on ${formatDate(toIsoDate(sought))}, within 1 year of ${formatDate(toIsoDate(avail))} (deadline ${formatDate(soughtToAcquireDeadline)}).`,
      });
      return {
        status: "protected",
        headline: "Protected under F-4 CSPA",
        body: `The child's CSPA age (${cspaAgeAtAvailability.years}y ${cspaAgeAtAvailability.months}m) is locked under 21 and the 1-year sought-to-acquire rule was met. The child must remain unmarried until U.S. entry.`,
        ageToday,
        twentyFirstBirthday: twentyFirstIso,
        pendingDays,
        pendingDuration,
        effectiveAgeOutDate,
        biologicalAgeAtAvailability,
        cspaAgeAtAvailability,
        soughtToAcquireDeadline,
        checks,
        errors: [],
      };
    }

    checks.push({
      id: "sought_late",
      state: "problem",
      text: `Action taken on ${formatDate(toIsoDate(sought))} was after the 1-year deadline (${formatDate(soughtToAcquireDeadline)}).`,
    });
    return {
      status: "needs_review",
      headline: "1-year sought-to-acquire deadline missed",
      body: `Even though CSPA age was under 21, failing to seek to acquire within 1 year of ${formatDate(toIsoDate(avail))} forfeits CSPA protection unless extraordinary circumstances apply. Consult an immigration lawyer.`,
      ageToday,
      twentyFirstBirthday: twentyFirstIso,
      pendingDays,
      pendingDuration,
      effectiveAgeOutDate,
      biologicalAgeAtAvailability,
      cspaAgeAtAvailability,
      soughtToAcquireDeadline,
      checks,
      errors: [],
    };
  }

  const daysUntilDeadline = diffDays(today, deadlineDate);
  if (daysUntilDeadline < 0) {
    checks.push({
      id: "deadline_passed",
      state: "problem",
      text: `The 1-year sought-to-acquire deadline (${formatDate(soughtToAcquireDeadline)}) has passed with no recorded action.`,
    });
    return {
      status: "needs_review",
      headline: "Urgent: 1-year sought-to-acquire window passed",
      body: `Record whether DS-260 was submitted or IV fees were paid by ${formatDate(soughtToAcquireDeadline)}. If not, consult an immigration attorney immediately.`,
      ageToday,
      twentyFirstBirthday: twentyFirstIso,
      pendingDays,
      pendingDuration,
      effectiveAgeOutDate,
      biologicalAgeAtAvailability,
      cspaAgeAtAvailability,
      soughtToAcquireDeadline,
      checks,
      errors: [],
    };
  }

  checks.push({
    id: "sought_action_needed",
    state: "review",
    text: `Submit DS-260 (or pay the IV fee) by ${formatDate(soughtToAcquireDeadline)} to lock CSPA age under the 1-year sought-to-acquire rule.`,
  });

  return {
    status: daysUntilDeadline <= 90 ? "at_risk" : "protected",
    headline:
      daysUntilDeadline <= 90
        ? `Act soon: CSPA 1-year deadline is ${formatDate(soughtToAcquireDeadline)}`
        : `CSPA age under 21 - seek to acquire by ${formatDate(soughtToAcquireDeadline)}`,
    body: `The child's CSPA age is ${cspaAgeAtAvailability.years}y ${cspaAgeAtAvailability.months}m (under 21). Complete DS-260 or pay the IV fee before ${formatDate(soughtToAcquireDeadline)} to lock protection.`,
    ageToday,
    twentyFirstBirthday: twentyFirstIso,
    pendingDays,
    pendingDuration,
    effectiveAgeOutDate,
    biologicalAgeAtAvailability,
    cspaAgeAtAvailability,
    soughtToAcquireDeadline,
    checks,
    errors: [],
  };
}
