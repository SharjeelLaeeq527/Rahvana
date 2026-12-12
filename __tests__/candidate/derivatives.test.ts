import {
  buildApplicantsForCandidate,
  deriveDerivativeCaseFlags,
  validateAndNormalizeDerivatives,
} from "@/lib/candidate/derivatives";

describe("F-4 derivatives roster validation", () => {
  const fixedNow = new Date("2026-12-01T00:00:00Z");

  it("validates a spouse and unmarried minor children and derives flags", () => {
    const result = validateAndNormalizeDerivatives(
      [
        {
          relation: "Spouse",
          fullName: "Sara Ahmed",
          dateOfBirth: "1992-05-10",
          status: "active",
        },
        {
          relation: "Child",
          fullName: "Ali Ahmed",
          dateOfBirth: "2012-03-14",
          status: "active",
          maritalStatus: "unmarried",
        },
      ],
      fixedNow
    );

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.derivatives).toHaveLength(2);
    expect(result.derivatives[0].id).toMatch(/^drv-/);
    expect(result.flags).toEqual({
      has_derivative_spouse: true,
      has_derivative_children: true,
      derivative_count: 2,
      has_applicant_age_16_plus: true,
      has_applicant_needing_pcc: true,
    });
  });

  it("rejects more than one non-removed spouse", () => {
    const result = validateAndNormalizeDerivatives(
      [
        { relation: "Spouse", fullName: "Spouse One", status: "active" },
        { relation: "Spouse", fullName: "Spouse Two", status: "joining_later" },
      ],
      fixedNow
    );

    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatch(/only one active or joining-later spouse/i);
  });

  it("rejects an active married child and allows soft-removed married child", () => {
    const activeMarried = validateAndNormalizeDerivatives(
      [
        {
          relation: "Child",
          fullName: "Zain",
          dateOfBirth: "2006-01-01",
          status: "active",
          maritalStatus: "married",
        },
      ],
      fixedNow
    );
    expect(activeMarried.valid).toBe(false);
    expect(activeMarried.errors[0]).toMatch(/cannot remain an active F-4 derivative while married/i);

    const removedMarried = validateAndNormalizeDerivatives(
      [
        {
          relation: "Child",
          fullName: "Zain",
          dateOfBirth: "2006-01-01",
          status: "removed",
          maritalStatus: "married",
          notes: "Child married",
        },
      ],
      fixedNow
    );
    expect(removedMarried.valid).toBe(true);
    expect(removedMarried.flags).toEqual({
      has_derivative_spouse: false,
      has_derivative_children: false,
      derivative_count: 0,
      has_applicant_age_16_plus: true,
      has_applicant_needing_pcc: true,
    });
  });

  it("warns (does not block) when a derivative child is 21 or older", () => {
    const result = validateAndNormalizeDerivatives(
      [
        {
          relation: "Child",
          fullName: "Bilal",
          dateOfBirth: "2004-06-01",
          status: "active",
          maritalStatus: "unmarried",
        },
      ],
      fixedNow
    );

    expect(result.valid).toBe(true);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toMatch(/CSPA/i);
  });

  it("builds active applicants with Principal first", () => {
    const applicants = buildApplicantsForCandidate({
      fullName: "Ahmed Khan",
      label: "Candidate 1",
      dateOfBirth: "1986-04-10",
      derivatives: [
        {
          id: "drv-1",
          relation: "Spouse",
          fullName: "Sara Khan",
          status: "active",
          removed: false,
        },
      ],
    });

    expect(applicants.map((a) => `${a.id}:${a.relation}`)).toEqual([
      "principal:Principal",
      "drv-1:Spouse",
    ]);
    expect(deriveDerivativeCaseFlags(applicants.slice(1)).derivative_count).toBe(1);
  });
});
