/**
 * Affidavit of Support (Form I-864) eligibility rules for the Sponsorship Calculator.
 *
 * Source: USCIS Form I-864 Instructions and Form I-864EZ Instructions, edition 08/24/26.
 *
 * - Household size counts every intending immigrant on the affidavit: the principal plus the
 *   spouse / children immigrating with them or within 6 months (Part 5, Item 1).
 * - A joint sponsor "must be able to meet the income requirements for all the persons he or she
 *   is sponsoring without combining resources with the petitioning sponsor or a second joint
 *   sponsor". There may be no more than two joint sponsors. Household members who sign Form
 *   I-864A DO combine with the petitioner.
 * - Assets must equal 5x the shortfall, or 3x when a U.S. citizen sponsors a spouse or a child
 *   aged 18 or older (Part 6, Item 10).
 * - Form I-864EZ may not be used when the beneficiary "is not the only person immigrating based
 *   upon the underlying visa petition", by a joint sponsor, or by a substitute sponsor.
 *
 * Pure functions, no UI. The component (components/tools/SponsorshipCalculatorTool.tsx)
 * re-exports getSponsorshipResult / calculateSponsorshipHouseholdSize for older imports.
 */

import { getSponsorshipThreshold, resolveJurisdiction } from "./povertyGuidelines";

export const I864_URL = "https://www.uscis.gov/sites/default/files/document/forms/i-864.pdf";
export const I864EZ_URL = "https://www.uscis.gov/sites/default/files/document/forms/i-864ez.pdf";
export const I864A_URL = "https://www.uscis.gov/sites/default/files/document/forms/i-864a.pdf";
export const I864W_URL = "https://www.uscis.gov/sites/default/files/document/forms/i-864w.pdf";

/** At most two joint sponsors (Form I-864 Instructions, "What is a Joint Sponsor?"). */
export const MAX_JOINT_SPONSORS = 2;

export interface JointSponsorInput {
  id?: string;
  name?: string;
  relationship?: string;
  annualIncome?: number;
  /**
   * People in the joint sponsor's own household, the joint sponsor included, NOT counting the
   * intending immigrants. Defaults to 1 (only the joint sponsor) when not given.
   */
  ownHouseholdSize?: number;
}

export interface JointSponsorResult {
  name: string;
  householdSize: number;
  requiredIncome: number;
  income: number;
  qualifies: boolean;
}

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Intending immigrants on this affidavit: principal + spouse + children. */
export const countIntendingImmigrants = (d: any): number =>
  (d.currentSponsoredApplicant ? 1 : 0) +
  (d.currentSponsoredSpouse ? 1 : 0) +
  (d.currentSponsoredChildren || 0);

export const calculateSponsorshipHouseholdSize = (d: any): number => {
  const sponsoringOwnSpouse = d.isMarried && d.relationshipToApplicant?.toLowerCase() === "spouse";

  return (
    1 + // Sponsor
    (d.isMarried && !sponsoringOwnSpouse ? 1 : 0) +
    (d.numberOfChildren || 0) +
    (d.taxDependents || 0) +
    (d.previousSponsoredCount || 0) +
    countIntendingImmigrants(d)
  );
};

/**
 * Assets must cover 5x the shortfall, or 3x for a U.S. citizen sponsoring a spouse or a child
 * aged 18 or older. (The orphan-adoption 1x case is not modelled by the calculator.)
 */
export const getAssetMultiplier = (d: any): 3 | 5 => {
  const isCitizen = d.sponsorStatus !== "greenCard";
  const rel = (d.beneficiaryRelationship || d.relationshipToApplicant || "").toLowerCase();
  const isSpouse = rel === "spouse";
  const isAdultChild = rel === "child" && d.childAgeBand === "18_20";
  return isCitizen && (isSpouse || isAdultChild) ? 3 : 5;
};

/** Each joint sponsor is tested alone against their own household plus the intending immigrants. */
export const evaluateJointSponsors = (d: any, povertyLevel: 100 | 125): JointSponsorResult[] => {
  const jurisdiction = resolveJurisdiction(d.state);
  const immigrants = countIntendingImmigrants(d);
  return ((d.jointSponsors || []) as JointSponsorInput[]).map((s, i) => {
    const own = Math.max(1, Math.floor(s.ownHouseholdSize || 1));
    const householdSize = own + immigrants;
    const requiredIncome = getSponsorshipThreshold(householdSize, povertyLevel, jurisdiction);
    const income = s.annualIncome || 0;
    return {
      name: s.name || `Joint sponsor ${i + 1}`,
      householdSize,
      requiredIncome,
      income,
      qualifies: income > 0 && income >= requiredIncome,
    };
  });
};

export const getSponsorshipResult = (d: any) => {
  // Child Citizenship Act of 2000 (INA Section 320) Exemption Check
  const isChildIna320Exempt =
    Boolean(d.isChildCitizenshipActExempt) ||
    (d.beneficiaryRelationship === "child" &&
      d.sponsorStatus === "citizen" &&
      d.childAgeBand === "under_18" &&
      d.childRelationshipType !== "stepchild" &&
      d.childLivesInUSCitizenCustody === true);

  if (isChildIna320Exempt) {
    return {
      isEligible: true,
      isExempt: true,
      isChildCitizenshipActExempt: true,
      exemptionReason: "Child Citizenship Act of 2000 (INA Section 320)",
      feeExempt: true,
      householdSize: 1,
      requiredIncome: 0,
      totalIncome: d.currentAnnualIncome || 0,
      primaryIncome: d.currentAnnualIncome || 0,
      hmIncome: 0,
      jsIncome: 0,
      assetIncome: 0,
      shortfall: 0,
      jointSponsorResults: [] as JointSponsorResult[],
      qualifiesVia: "exempt" as const,
      state: d.state || "",
      jurisdiction: resolveJurisdiction(d.state),
      forms: [
        {
          id: "i864w",
          name: "Form I-864W",
          sub: "Request for Exemption for Intending Immigrant (Child Citizenship Act, INA Section 320)",
          url: I864W_URL,
        },
      ],
      raw: d,
    };
  }

  // Self-petition Check
  if (d.isVAWA || d.isWidow || d.isSpecialImmigrant) {
    return {
      isEligible: true,
      isSelfPetition: true,
      householdSize: 1,
      requiredIncome: 0,
      totalIncome: d.currentAnnualIncome || 0,
      primaryIncome: d.currentAnnualIncome || 0,
      hmIncome: 0,
      jsIncome: 0,
      assetIncome: 0,
      shortfall: 0,
      jointSponsorResults: [] as JointSponsorResult[],
      qualifiesVia: "exempt" as const,
      state: d.state || "",
      jurisdiction: resolveJurisdiction(d.state),
      forms: [
        {
          id: "i864w",
          name: "Form I-864W",
          sub: "Request for Exemption for Intending Immigrant",
          url: I864W_URL,
        },
      ],
      raw: d,
    };
  }

  const householdSize = calculateSponsorshipHouseholdSize(d);
  const jurisdiction = resolveJurisdiction(d.state);
  // 100% of the guidelines only for an active-duty petitioner sponsoring their own spouse or
  // child (Form I-864P); every other case, and every joint sponsor, uses 125%.
  const relLower = d.relationshipToApplicant?.toLowerCase();
  const isSpouseOrChildPetition =
    d.beneficiaryRelationship === "spouse" ||
    d.beneficiaryRelationship === "child" ||
    relLower === "spouse" ||
    relLower === "child" ||
    (!d.beneficiaryRelationship && !relLower);
  const povertyLevel: 100 | 125 =
    d.isMilitary && d.currentSponsoredApplicant && isSpouseOrChildPetition ? 100 : 125;
  const requiredIncome = getSponsorshipThreshold(householdSize, povertyLevel, jurisdiction);

  // Primary Income Logic (AGI Fallback)
  const primaryIncome = d.currentAnnualIncome > 0 ? d.currentAnnualIncome : d.agi || 0;

  // Household members (Form I-864A) combine with the petitioner.
  const hmIncome = (d.householdMembers || []).reduce(
    (sum: number, m: any) => sum + (m.annualIncome || 0),
    0
  );

  const assetMultiplier = getAssetMultiplier(d);
  const usableAssets = (d.assetValue || 0) / assetMultiplier;

  // The petitioner's side: own income + I-864A household members + assets. Joint sponsors are
  // NOT added here; each is tested on its own below.
  const totalIncome = primaryIncome + hmIncome + usableAssets;
  const petitionerQualifies = totalIncome >= requiredIncome;

  // Joint sponsors (at most two). Only the first two count.
  const jointSponsorResults = evaluateJointSponsors(
    { ...d, jointSponsors: (d.jointSponsors || []).slice(0, MAX_JOINT_SPONSORS) },
    125
  );
  const jsIncome = jointSponsorResults.reduce((sum, s) => sum + s.income, 0);
  const jointSponsorQualifies = jointSponsorResults.some((s) => s.qualifies);

  const isEligible = petitionerQualifies || jointSponsorQualifies;
  const qualifiesVia = petitionerQualifies
    ? ("petitioner" as const)
    : jointSponsorQualifies
      ? ("joint_sponsor" as const)
      : null;

  const moreThanOneImmigrant = countIntendingImmigrants(d) > 1;

  const forms: any[] = [];
  if (d.sponsorDeceased) {
    forms.push({
      id: "i864",
      name: "Form I-864, Substitute Sponsor",
      sub: "Required when original petitioner is deceased",
      url: I864_URL,
    });
  } else if (
    !moreThanOneImmigrant &&
    !hmIncome &&
    !jsIncome &&
    (d.assetValue || 0) === 0 &&
    primaryIncome >= requiredIncome
  ) {
    forms.push({
      id: "i864ez",
      name: "Form I-864EZ, Petitioner",
      sub: "Simplified affidavit: petitioner qualifies alone with wage/salary income",
      url: I864EZ_URL,
    });
  } else {
    forms.push({
      id: "i864",
      name: "Form I-864, Petitioner",
      sub: moreThanOneImmigrant
        ? "Full affidavit of support. Form I-864EZ cannot be used when more than one person immigrates on the petition."
        : "Full affidavit of support for the petitioner",
      url: I864_URL,
    });
  }

  (d.householdMembers || []).forEach((m: any, i: number) => {
    forms.push({
      id: "i864a",
      name: `Form I-864A, Household Member (${m.relationship || i + 1})`,
      sub: "Contract between sponsor and household member",
      url: I864A_URL,
    });
  });

  jointSponsorResults.forEach((s) => {
    if (s.income <= 0) return;
    forms.push({
      id: "i864",
      name: `Form I-864, Joint Sponsor (${s.name})`,
      sub: s.qualifies
        ? "Qualifies on their own income"
        : "Does not meet the requirement on their own income; a joint sponsor cannot combine income with the petitioner",
      url: I864_URL,
    });
  });

  return {
    isEligible,
    petitionerQualifies,
    qualifiesVia,
    householdSize,
    requiredIncome,
    totalIncome,
    primaryIncome,
    hmIncome,
    jsIncome,
    jointSponsorResults,
    assetIncome: usableAssets,
    assetMultiplier,
    shortfall: Math.max(0, requiredIncome - totalIncome),
    state: d.state || "",
    jurisdiction,
    forms,
    raw: d,
  };
};
