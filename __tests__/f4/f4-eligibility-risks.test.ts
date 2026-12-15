/**
 * F-4 eligibility risk flags (lib/case-strength/categories/f4.ts). Risk: the eligibility quest
 * tells a user their case does not qualify, but Case Health shows nothing, because the F-4
 * detector returned an empty list.
 */

import { detectF4EligibilityRisks, F4_PROFILE } from "@/lib/case-strength/categories/f4";

const ids = (answers: Parameters<typeof detectF4EligibilityRisks>[0]) =>
  detectF4EligibilityRisks(answers).map((f) => `${f.id}:${f.severity}`);

describe("detectF4EligibilityRisks", () => {
  it("returns nothing for a clean full-sibling case or no answers", () => {
    expect(ids(null)).toEqual([]);
    expect(
      ids({
        q1: { q1s1: "citizen", q1s2: "yes", q1s3: "naturalized", q1s4: "yes", q1s5: "match" },
        q2: { q2s1: "full", q2s6: "no" },
        q3: { q3s1: ["petitioner_birth", "beneficiary_birth"], q3s2: "match", q3s3: ["not_needed"], q3s4: "yes" },
        q4: { q4s1: "no", q4s2: "no", q4s3: "no", q4s4: "yes", q4s5: "yes" },
      })
    ).toEqual([]);
  });

  it("flags quest 'stop' answers as critical", () => {
    expect(ids({ q1: { q1s1: "lpr" } })).toEqual(["f4_petitioner_not_citizen:critical"]);
    expect(ids({ q1: { q1s2: "no" } })).toEqual(["f4_petitioner_under_21:critical"]);
    expect(ids({ q2: { q2s1: "not_sibling" } })).toEqual(["f4_not_a_sibling:critical"]);
    expect(ids({ q2: { q2s1: "step", q2s4: "no" } })).toEqual(["f4_step_marriage_after_18:critical"]);
    expect(ids({ q2: { q2s1: "adopted", q2s5: "no", q2s5b: "yes", q2s5c: "yes" } })).toEqual(["f4_adoption_age:critical"]);
  });

  it("flags a half sibling through the father with no legitimation as critical", () => {
    expect(ids({ q2: { q2s1: "half_father", q2s2: "no", q2s3: "no", q2s2b: "sequential" } })).toEqual([
      "f4_father_not_legitimated:critical",
    ]);
  });

  it("ignores branch answers that do not belong to the chosen relationship", () => {
    // A stale step answer left behind after switching to full siblings must not flag.
    expect(ids({ q2: { q2s1: "full", q2s4: "no", q2s5: "no", q2s3: "no" } })).toEqual([]);
  });

  it("treats missing primary records as critical only when there is no backup evidence", () => {
    expect(ids({ q3: { q3s1: ["none"], q3s3: ["frc"] } })).toEqual(["f4_no_primary_records:warning"]);
    expect(ids({ q3: { q3s1: ["none"], q3s3: ["none"] } })).toEqual(["f4_no_primary_records:critical"]);
  });

  it("flags beneficiary screening answers", () => {
    expect(ids({ q4: { q4s1: "yes", q4s3: "unsure" } })).toEqual([
      "f4_immigration_history:critical",
      "f4_unlawful_presence_unclear:warning",
    ]);
  });

  it("is the detector the F-4 profile uses, and its copy is plain ASCII", () => {
    expect(F4_PROFILE.detectEligibilityRisks).toBe(detectF4EligibilityRisks);
    const all = detectF4EligibilityRisks({
      q1: { q1s1: "other", q1s2: "unsure", q1s4: "no", q1s5: "unsure" },
      q2: { q2s1: "half_father", q2s2b: "overlapping", q2s3: "unsure", q2s6: "yes" },
      q3: { q3s1: ["none"], q3s2: "unsure", q3s3: ["none"], q3s4: "no" },
      q4: { q4s1: "unsure", q4s2: "yes", q4s4: "no", q4s5: "no" },
    });
    for (const f of all) {
      expect(`${f.title} ${f.advisory}`).toMatch(/^[\x20-\x7E]*$/);
    }
  });
});

describe("detectF4EligibilityRisks: adoption and father branches", () => {
  it("flags each unmet adoption requirement separately", () => {
    expect(ids({ q2: { q2s1: "adopted", q2s5: "yes", q2s5b: "no", q2s5c: "unsure" } })).toEqual([
      "f4_adoption_custody:critical",
      "f4_adoption_no_common_parent_unclear:warning",
    ]);
  });

  it("treats either legitimation path as meeting the requirement", () => {
    expect(ids({ q2: { q2s1: "half_father", q2s2: "no", q2s3: "legitimated", q2s2b: "sequential" } })).toEqual([]);
    expect(ids({ q2: { q2s1: "half_father", q2s2: "no", q2s3: "bona_fide", q2s2b: "sequential" } })).toEqual([]);
  });

});

describe("detectF4EligibilityRisks: quest screens added in the Dec 2026 rewrite", () => {
  it("flags overlapping paternal marriages from q2s2c", () => {
    expect(ids({ q2: { q2s1: "half_father", q2s2: "yes", q2s2b: "yes", q2s2c: "overlapping" } })).toEqual([
      "f4_father_overlapping_marriages:warning",
    ]);
  });

  it("flags an earlier marriage that did not end before the later one (q2s2b)", () => {
    expect(ids({ q2: { q2s1: "half_father", q2s2: "yes", q2s2b: "no", q2s2c: "no_overlap" } })).toEqual([
      "f4_prior_marriage_not_ended:warning",
    ]);
  });

  it("flags a guardianship order instead of a court adoption as critical (q2s5d)", () => {
    expect(
      ids({ q2: { q2s1: "adopted", q2s5: "yes", q2s5b: "yes", q2s5c: "yes", q2s5d: "no" } })
    ).toEqual(["f4_adoption_not_court_decree:critical"]);
  });

  it("warns when a continuing step-family relationship is not documented (q2s4c)", () => {
    const base = { q2s1: "step", q2s4: "yes", q2s4b: "ended_continuing" };
    expect(ids({ q2: { ...base, q2s4c: "relationship_no_evidence" } })).toEqual([
      "f4_step_relationship_undocumented:warning",
    ]);
    expect(ids({ q2: { ...base, q2s4c: "yes" } })).toEqual([
      "f4_step_relationship_continuing:advisory",
    ]);
  });
});
