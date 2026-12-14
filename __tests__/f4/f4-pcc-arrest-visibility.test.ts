import { applicantMatchesRule, getApplicantsMissingDobForStep } from "@/lib/journey/applicantHelpers";
import { computeF4VisibilityFlags } from "@/lib/journey/f4ApplicantProjection";
import { deriveDerivativeCaseFlags, validateAndNormalizeDerivatives } from "@/lib/candidate/derivatives";
import f4 from "@/data/visa-category/f-4.json";
import type { ApplicantVisibleWhen, JourneyApplicant } from "@/types/applicant";

const NOW = new Date("2026-12-01T00:00:00Z");

const pccStep = (f4 as any).chapters
  .find((c: any) => c.chapter_key === "chapter_3")
  .steps.find((s: any) => s.step_key === "step_3_3");
const rule = pccStep.applicant_visible_when as ApplicantVisibleWhen;

function person(overrides: Partial<JourneyApplicant>): JourneyApplicant {
  return {
    id: "drv-child",
    relation: "Child",
    fullName: "Child",
    status: "active",
    removed: false,
    ...overrides,
  };
}

describe("F-4 step 3.3 police certificate: under-16 with an arrest record", () => {
  it("is wired in the JSON (per-applicant rule + step-level flag)", () => {
    expect(rule.minAge).toBe(16);
    expect(rule.anyAgeIfArrested).toBe(true);
    expect(pccStep.visible_when).toEqual({ has_applicant_needing_pcc: true });
  });

  it("gives an under-16 child a sub-task only when arrested", () => {
    const child = person({ dateOfBirth: "2014-01-01" });
    expect(applicantMatchesRule(child, rule, NOW)).toBe(false);
    expect(applicantMatchesRule({ ...child, hasArrestRecord: true }, rule, NOW)).toBe(true);
  });

  it("still includes everyone 16 or older", () => {
    expect(applicantMatchesRule(person({ dateOfBirth: "2008-01-01" }), rule, NOW)).toBe(true);
  });

  it("does not lift the age limit on rules without anyAgeIfArrested", () => {
    const plain: ApplicantVisibleWhen = { minAge: 16 };
    const child = person({ dateOfBirth: "2014-01-01", hasArrestRecord: true });
    expect(applicantMatchesRule(child, plain, NOW)).toBe(false);
  });

  it("an arrested applicant with no DOB is not reported as missing a DOB", () => {
    const step = { applicant_scope: "per_applicant", applicant_visible_when: rule };
    const noDob = person({ hasArrestRecord: true });
    expect(getApplicantsMissingDobForStep(step, [noDob])).toEqual([]);
    expect(getApplicantsMissingDobForStep(step, [person({})])).toHaveLength(1);
  });

  it("raises has_applicant_needing_pcc for an arrested under-16 only", () => {
    const principal = person({ id: "principal", relation: "Principal", dateOfBirth: "2012-01-01" });
    const child = person({ dateOfBirth: "2015-01-01" });
    const clean = computeF4VisibilityFlags([principal, child], NOW);
    expect(clean.has_applicant_age_16_plus).toBe(false);
    expect(clean.has_applicant_needing_pcc).toBe(false);

    const arrested = computeF4VisibilityFlags([principal, { ...child, hasArrestRecord: true }], NOW);
    expect(arrested.has_applicant_age_16_plus).toBe(false);
    expect(arrested.has_applicant_needing_pcc).toBe(true);

    const removed = computeF4VisibilityFlags(
      [principal, { ...child, hasArrestRecord: true, status: "removed", removed: true }],
      NOW
    );
    expect(removed.has_applicant_needing_pcc).toBe(false);
  });

  it("keeps hasArrestRecord through roster validation and the client flags", () => {
    const result = validateAndNormalizeDerivatives(
      [{ relation: "Child", fullName: "Ali", dateOfBirth: "2015-01-01", hasArrestRecord: true }],
      NOW
    );
    expect(result.valid).toBe(true);
    expect(result.derivatives[0].hasArrestRecord).toBe(true);
    expect(deriveDerivativeCaseFlags(result.derivatives, NOW, "2012-01-01").has_applicant_needing_pcc).toBe(
      true
    );
    expect(
      deriveDerivativeCaseFlags(
        [{ ...result.derivatives[0], hasArrestRecord: undefined }],
        NOW,
        "2012-01-01"
      ).has_applicant_needing_pcc
    ).toBe(false);
  });
});

describe("F-4 step 3.3 police certificate: sibling with no date of birth on file", () => {
  // The sibling's own DOB is often not saved. Hiding the police certificate step on that
  // guess left adult siblings without it.
  it("still shows the step (server flag matches the client helper)", () => {
    const principal = person({ id: "principal", relation: "Principal", dateOfBirth: undefined });
    expect(computeF4VisibilityFlags([principal], NOW).has_applicant_needing_pcc).toBe(true);
    expect(deriveDerivativeCaseFlags([], NOW, undefined).has_applicant_needing_pcc).toBe(true);
  });

  it("does not treat a derivative with no DOB as 16+", () => {
    const principal = person({ id: "principal", relation: "Principal", dateOfBirth: "2012-01-01" });
    const noDobChild = person({ dateOfBirth: undefined });
    expect(computeF4VisibilityFlags([principal, noDobChild], NOW).has_applicant_needing_pcc).toBe(false);
  });

  it("asks for the sibling's DOB on the step instead of silently dropping them", () => {
    const principal = person({ id: "principal", relation: "Principal", dateOfBirth: undefined });
    expect(getApplicantsMissingDobForStep(pccStep, [principal]).map((p) => p.id)).toEqual([
      "principal",
    ]);
  });
});
