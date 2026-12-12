/**
 * Affidavit of Support rules (lib/tools/sponsorship/affidavitOfSupport.ts), checked against the
 * USCIS Form I-864 and I-864EZ Instructions, edition 08/24/26.
 * Risk: the calculator tells a family they qualify when they do not (joint sponsor income added
 * to the petitioner's, wrong asset multiplier) or recommends a form they are not allowed to use.
 */

import {
  calculateSponsorshipHouseholdSize,
  countIntendingImmigrants,
  getAssetMultiplier,
  getSponsorshipResult,
} from "@/lib/tools/sponsorship/affidavitOfSupport";
import { getSponsorshipThreshold } from "@/lib/tools/sponsorship/povertyGuidelines";

const need = (size: number) => getSponsorshipThreshold(size, 125, "contiguous");

// F-4 base case: single U.S. citizen petitioner, no dependents, sponsoring the sibling only.
const f4 = (extra: Record<string, unknown> = {}) => ({
  state: "TX",
  sponsorStatus: "citizen",
  isMarried: false,
  relationshipToApplicant: "sibling",
  beneficiaryRelationship: "sibling",
  numberOfChildren: 0,
  taxDependents: 0,
  previousSponsoredCount: 0,
  currentSponsoredApplicant: true,
  currentSponsoredSpouse: false,
  currentSponsoredChildren: 0,
  currentAnnualIncome: 0,
  householdMembers: [],
  jointSponsors: [],
  assetValue: 0,
  ...extra,
});

describe("household size counts every intending immigrant (I-864 Part 5, Item 1)", () => {
  it("F-4: sibling + spouse + two children", () => {
    const d = f4({ currentSponsoredSpouse: true, currentSponsoredChildren: 2 });
    expect(countIntendingImmigrants(d)).toBe(4);
    expect(calculateSponsorshipHouseholdSize(d)).toBe(5); // petitioner + 4
  });
});

describe("joint sponsors never combine with the petitioner", () => {
  it("petitioner short + joint sponsor short = not eligible, even if the sum is enough", () => {
    const required = need(2);
    const r = getSponsorshipResult(
      f4({
        currentAnnualIncome: Math.floor(required / 2),
        // Joint sponsor's own household of 1 + the sibling = 2; give them just under that.
        jointSponsors: [{ name: "JS", annualIncome: required - 1, ownHouseholdSize: 1 }],
      })
    );
    expect(r.isEligible).toBe(false);
    expect(r.totalIncome).toBe(Math.floor(required / 2)); // joint sponsor not added
  });

  it("a joint sponsor who qualifies alone makes the case eligible", () => {
    const r = getSponsorshipResult(
      f4({
        currentAnnualIncome: 1000,
        jointSponsors: [{ name: "JS", annualIncome: need(2), ownHouseholdSize: 1 }],
      })
    );
    expect(r.isEligible).toBe(true);
    expect(r.petitionerQualifies).toBe(false);
    expect(r.qualifiesVia).toBe("joint_sponsor");
  });

  it("the joint sponsor's household = their own household + every intending immigrant", () => {
    const r = getSponsorshipResult(
      f4({
        currentSponsoredSpouse: true,
        currentSponsoredChildren: 1,
        jointSponsors: [{ name: "JS", annualIncome: 1, ownHouseholdSize: 3 }],
      })
    );
    expect(r.jointSponsorResults[0].householdSize).toBe(6); // 3 own + 3 immigrants
    expect(r.jointSponsorResults[0].requiredIncome).toBe(need(6));
  });

  it("only two joint sponsors count", () => {
    const r = getSponsorshipResult(
      f4({
        jointSponsors: [
          { name: "A", annualIncome: 1 },
          { name: "B", annualIncome: 1 },
          { name: "C", annualIncome: need(2) * 10 },
        ],
      })
    );
    expect(r.jointSponsorResults).toHaveLength(2);
    expect(r.isEligible).toBe(false);
  });

  it("I-864A household members still combine with the petitioner", () => {
    const required = need(2);
    const r = getSponsorshipResult(
      f4({
        currentAnnualIncome: Math.ceil(required / 2),
        householdMembers: [{ relationship: "spouse", annualIncome: Math.ceil(required / 2) }],
      })
    );
    expect(r.isEligible).toBe(true);
  });
});

describe("asset multiplier (I-864 Part 6, Item 10)", () => {
  it.each([
    [{ beneficiaryRelationship: "spouse", sponsorStatus: "citizen" }, 3],
    [{ beneficiaryRelationship: "spouse", sponsorStatus: "greenCard" }, 5],
    [{ beneficiaryRelationship: "child", sponsorStatus: "citizen", childAgeBand: "18_20" }, 3],
    [{ beneficiaryRelationship: "child", sponsorStatus: "citizen", childAgeBand: "under_18" }, 5],
    [{ beneficiaryRelationship: "parent", sponsorStatus: "citizen" }, 5], // the instructions' own example
    [{ beneficiaryRelationship: "sibling", sponsorStatus: "citizen" }, 5],
  ])("%j -> %i x", (d, want) => {
    expect(getAssetMultiplier(d)).toBe(want);
  });
});

describe("Form I-864EZ only when the beneficiary is the only immigrant", () => {
  it("one immigrant, petitioner qualifies alone: I-864EZ", () => {
    const r = getSponsorshipResult(f4({ currentAnnualIncome: need(2) }));
    expect(r.forms[0].id).toBe("i864ez");
  });

  it("sibling with a spouse: full I-864, never I-864EZ", () => {
    const r = getSponsorshipResult(f4({ currentSponsoredSpouse: true, currentAnnualIncome: need(3) }));
    expect(r.forms.map((f: { id: string }) => f.id)).not.toContain("i864ez");
    expect(r.forms[0].id).toBe("i864");
  });
});

describe("100% poverty line for an active-duty sponsor (Form I-864P)", () => {
  const need100 = (size: number) => getSponsorshipThreshold(size, 100, "contiguous");

  it("applies only when the petitioner sponsors their own spouse or child", () => {
    const spouse = getSponsorshipResult(
      f4({ isMilitary: true, relationshipToApplicant: "spouse", beneficiaryRelationship: "spouse" })
    );
    expect(spouse.requiredIncome).toBe(need100(2));
  });

  it("does not apply to a sibling petition", () => {
    const r = getSponsorshipResult(f4({ isMilitary: true }));
    expect(r.requiredIncome).toBe(need(2));
  });

  it("never applies to a joint sponsor", () => {
    const r = getSponsorshipResult(
      f4({
        isMilitary: true,
        relationshipToApplicant: "spouse",
        beneficiaryRelationship: "spouse",
        jointSponsors: [{ name: "JS", annualIncome: 1, ownHouseholdSize: 1 }],
      })
    );
    expect(r.jointSponsorResults[0].requiredIncome).toBe(need(2));
  });
});
