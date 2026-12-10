/**
 * I-130 pre-fill from the F-4 journey (lib/forms/i130JourneyPrefill.ts). Risk: item 1.a
 * ("related through adoption?") pre-selected wrongly, or a user's own answer overwritten.
 */

import {
  ELIGIBILITY_ANSWERS_KEY,
  applyPrefillToEmptyFields,
  getI130JourneyPrefill,
  siblingAdoptionFromEligibility,
} from "@/lib/forms/i130JourneyPrefill";

const meta = (q2s1?: string) =>
  q2s1 === undefined ? {} : { [ELIGIBILITY_ANSWERS_KEY]: { q2: { q2s1 } } };

describe("item 1.a from the eligibility quest", () => {
  it("adopted sibling = Yes", () => {
    expect(siblingAdoptionFromEligibility(meta("adopted"))).toBe("Yes");
  });

  it.each(["full", "half_mother", "half_father", "step"])("%s sibling = No", (rel) => {
    expect(siblingAdoptionFromEligibility(meta(rel))).toBe("No");
  });

  it.each(["unsure", "not_sibling"])("%s leaves it for the user", (rel) => {
    expect(siblingAdoptionFromEligibility(meta(rel))).toBeNull();
  });

  it("no quest answers leaves it for the user", () => {
    expect(siblingAdoptionFromEligibility(meta())).toBeNull();
    expect(siblingAdoptionFromEligibility(null)).toBeNull();
  });
});

describe("getI130JourneyPrefill", () => {
  it("suggests 1.a only on an F-4 journey", () => {
    expect(getI130JourneyPrefill("F-4", meta("adopted"))).toEqual({ sibling_adoption: "Yes" });
    expect(getI130JourneyPrefill("f4_candidate2", meta("full"))).toEqual({ sibling_adoption: "No" });
    expect(getI130JourneyPrefill("IR-5", meta("adopted"))).toEqual({});
    expect(getI130JourneyPrefill(undefined, meta("adopted"))).toEqual({});
  });
});

describe("applyPrefillToEmptyFields", () => {
  it("fills empty fields only; a saved answer wins", () => {
    expect(applyPrefillToEmptyFields({ sibling_adoption: "" }, { sibling_adoption: "Yes" })).toEqual({
      sibling_adoption: "Yes",
    });
    expect(applyPrefillToEmptyFields({ sibling_adoption: "No" }, { sibling_adoption: "Yes" })).toEqual({
      sibling_adoption: "No",
    });
    expect(applyPrefillToEmptyFields({ a: "x" }, null)).toEqual({ a: "x" });
  });
});
