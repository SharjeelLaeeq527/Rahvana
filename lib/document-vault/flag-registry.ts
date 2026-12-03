import { ScenarioFlags } from "./types";

export interface FlagOption {
  label: string;
  value: string | boolean;
}

export interface FlagField {
  key: keyof ScenarioFlags;
  type: "checkbox" | "radio";
  label: string;
  description?: string;
  options?: FlagOption[]; // Used for radio fields (e.g. relationship types)
  defaultValue?: any;
  showIf?: (flags: ScenarioFlags) => boolean; // For conditional child flags
}

export interface FlagGroup {
  groupName: string;
  fields: FlagField[];
}

export const VISA_FLAG_REGISTRY: Record<string, FlagGroup[]> = {
  "IR-1": [
    {
      groupName: "Marriage History",
      fields: [
        {
          key: "prior_marriage_petitioner",
          type: "checkbox",
          label: "Prior Marriage (Petitioner)",
          description: "Petitioner was previously married"
        },
        {
          key: "prior_marriage_beneficiary",
          type: "checkbox",
          label: "Prior Marriage (Beneficiary)",
          description: "Beneficiary was previously married"
        },
        {
          key: "prior_spouse_death",
          type: "checkbox",
          label: "Former Spouse Deceased",
          description: "Prior marriage ended due to death of spouse"
        }
      ]
    },
    {
      groupName: "Additional Info",
      fields: [
        {
          key: "name_change_any_party",
          type: "checkbox",
          label: "Name Change",
          description: "Any party changed their name"
        },
        {
          key: "has_children",
          type: "checkbox",
          label: "Children Under 21",
          description: "Has unmarried children under 21"
        }
      ]
    }
  ],
  // "CR-1": [
  //   {
  //     groupName: "Marriage History",
  //     fields: [
  //       {
  //         key: "prior_marriage_petitioner",
  //         type: "checkbox",
  //         label: "Prior Marriage (Petitioner)",
  //         description: "Petitioner was previously married"
  //       },
  //       {
  //         key: "prior_marriage_beneficiary",
  //         type: "checkbox",
  //         label: "Prior Marriage (Beneficiary)",
  //         description: "Beneficiary was previously married"
  //       }
  //     ]
  //   },
  //   {
  //     groupName: "Additional Info",
  //     fields: [
  //       {
  //         key: "name_change_any_party",
  //         type: "checkbox",
  //         label: "Name Change",
  //         description: "Any party changed their name"
  //       }
  //     ]
  //   }
  // ],
  "IR-2": [
    {
      groupName: "Petitioner-Child Relationship Type",
      fields: [
        {
          key: "child_relationship_type",
          type: "radio",
          label: "Qualifying Relationship to Child",
          options: [
            { label: "Biological Mother (Natural birth mother)", value: "bio_mother" },
            { label: "Biological Father (Parents married to each other)", value: "bio_father_married" },
            { label: "Biological Father (Parents unmarried / born out of wedlock)", value: "bio_father_unmarried" },
            { label: "Stepparent (Married child's parent before child turned 18)", value: "stepchild" },
            { label: "Adoptive Parent (Adoption completed before age 16)", value: "adopted" },
          ],
          defaultValue: "bio_mother",
        },
      ],
    },
    {
      groupName: "Child Situation and Consular Details",
      fields: [
        {
          key: "child_age_16_or_older",
          type: "checkbox",
          label: "Child is 16 Years of Age or Older",
          description: "Police certificates are only required for applicants aged 16 and older.",
        },
        {
          key: "child_custody_or_consent_required",
          type: "checkbox",
          label: "Other Biological Parent Not Immigrating / Custody Consent Required",
          description: "Requires sole legal custody decree or notarized consent letter from the non-accompanying parent.",
        },
        {
          key: "parent_prior_marriages",
          type: "checkbox",
          label: "Parents Had Prior Marriages",
          description: "Proof that all earlier marriages of petitioner or child's parent ended legally.",
          showIf: (flags) => flags.child_relationship_type === "stepchild" || flags.child_relationship_type === "bio_father_married",
        },
        {
          key: "step_relationship_ended",
          type: "checkbox",
          label: "Stepparent Marriage Has Ended (Divorce/Death)",
          description: "Requires evidence that a bona fide stepparent-stepchild relationship continued.",
          showIf: (flags) => flags.child_relationship_type === "stepchild",
        },
        {
          key: "child_prior_marriages",
          type: "checkbox",
          label: "Child Was Previously Married",
          description: "Proof of legal termination of the child's prior marriage (child must be unmarried).",
        },
        {
          key: "name_change_any_party",
          type: "checkbox",
          label: "Name Change or Identity Discrepancy",
          description: "Different names or spellings across civil records and passport.",
        },
        {
          key: "primary_record_available",
          type: "checkbox",
          label: "Primary Birth Certificate Unavailable / Late-Registered",
          description: "Primary birth certificate cannot be obtained or was registered after age 1.",
          defaultValue: true,
        },
      ],
    },
  ],
  "CR-2": [
    {
      groupName: "Petitioner-Child Relationship Type",
      fields: [
        {
          key: "child_relationship_type",
          type: "radio",
          label: "Qualifying Relationship to Child",
          options: [
            { label: "Biological Mother (Natural birth mother)", value: "bio_mother" },
            { label: "Biological Father (Parents married to each other)", value: "bio_father_married" },
            { label: "Biological Father (Parents unmarried / born out of wedlock)", value: "bio_father_unmarried" },
            { label: "Stepparent (Married child's parent before child turned 18)", value: "stepchild" },
            { label: "Adoptive Parent (Adoption completed before age 16)", value: "adopted" },
          ],
          defaultValue: "bio_mother",
        },
      ],
    },
    {
      groupName: "Child Situation and Consular Details",
      fields: [
        {
          key: "child_age_16_or_older",
          type: "checkbox",
          label: "Child is 16 Years of Age or Older",
          description: "Police certificates are only required for applicants aged 16 and older.",
        },
        {
          key: "child_custody_or_consent_required",
          type: "checkbox",
          label: "Other Biological Parent Not Immigrating / Custody Consent Required",
          description: "Requires sole legal custody decree or notarized consent letter from the non-accompanying parent.",
        },
        {
          key: "parent_prior_marriages",
          type: "checkbox",
          label: "Parents Had Prior Marriages",
          description: "Proof that all earlier marriages of petitioner or child's parent ended legally.",
          showIf: (flags) => flags.child_relationship_type === "stepchild" || flags.child_relationship_type === "bio_father_married",
        },
        {
          key: "step_relationship_ended",
          type: "checkbox",
          label: "Stepparent Marriage Has Ended (Divorce/Death)",
          description: "Requires evidence that a bona fide stepparent-stepchild relationship continued.",
          showIf: (flags) => flags.child_relationship_type === "stepchild",
        },
        {
          key: "child_prior_marriages",
          type: "checkbox",
          label: "Child Was Previously Married",
          description: "Proof of legal termination of the child's prior marriage (child must be unmarried).",
        },
        {
          key: "name_change_any_party",
          type: "checkbox",
          label: "Name Change or Identity Discrepancy",
          description: "Different names or spellings across civil records and passport.",
        },
        {
          key: "primary_record_available",
          type: "checkbox",
          label: "Primary Birth Certificate Unavailable / Late-Registered",
          description: "Primary birth certificate cannot be obtained or was registered after age 1.",
          defaultValue: true,
        },
      ],
    },
  ],
  "IR-5": [
    {
      groupName: "Petitioner-Parent Relationship Type",
      fields: [
        {
          key: "relationship_type",
          type: "radio",
          label: "Petitioner-Parent Relationship Type",
          options: [
            { label: "Biological mother, the petitioner's birth mother", value: "biological_mother" },
            { label: "Biological father, parents were legally married to each other", value: "father_married" },
            { label: "Biological father, parents were never married to each other", value: "father_unmarried" },
            { label: "Stepparent, a stepfather or stepmother", value: "stepparent" },
            { label: "Adoptive parent", value: "adoptive" },
          ]
        }
      ]
    },
    {
      groupName: "Additional Situations",
      fields: [
        {
          key: "stepparent_bio_parent_prior_marriages",
          type: "checkbox",
          label: "Biological Parent Prior Marriages",
          description: "The biological parent who married the stepparent had prior marriages.",
          showIf: (flags) => flags.relationship_type === "stepparent"
        },
        {
          key: "name_discrepancy",
          type: "checkbox",
          label: "Name or Identity Discrepancies",
          description: "There are name variations or spelling differences across the records."
        },
        {
          key: "primary_record_available",
          type: "checkbox",
          label: "Primary Birth Record Unavailable",
          description: "The primary birth certificate is unavailable, late-registered, or has inconsistencies.",
          defaultValue: true
        },
        {
          key: "parent_prior_marriages",
          type: "checkbox",
          label: "Parent's Prior Marriages",
          description: "The parent has prior marriages, divorces, or is widowed."
        }
      ]
    }
  ],
  "F-4": [
    {
      groupName: "Petitioner-Sibling Relationship Type",
      fields: [
        {
          key: "f4_sibling_relationship",
          type: "radio",
          label: "How the Petitioner and the Beneficiary Are Siblings",
          options: [
            { label: "Full siblings, same mother and same father", value: "full_siblings" },
            { label: "Half siblings through the mother (same mother only)", value: "maternal_half" },
            { label: "Half siblings through the father (same father only)", value: "paternal_half" },
            { label: "Stepsiblings, related through a parent's marriage", value: "step_siblings" },
            { label: "Adopted sibling", value: "adopted" },
          ],
          defaultValue: "full_siblings",
        },
      ],
    },
    {
      groupName: "Relationship Evidence Situations",
      fields: [
        {
          key: "f4_born_out_of_wedlock",
          type: "checkbox",
          label: "A Sibling Was Born to Unmarried Parents",
          description:
            "The relationship runs through the father and the petitioner or the beneficiary was born out of wedlock.",
          showIf: (flags) =>
            flags.f4_sibling_relationship === "full_siblings" ||
            flags.f4_sibling_relationship === "paternal_half",
        },
        {
          key: "f4_parent_prior_marriages",
          type: "checkbox",
          label: "A Parent Had a Prior Marriage",
          description:
            "A parent named in the sibling relationship was married before. Proof that the earlier marriage ended is needed.",
        },
        {
          key: "f4_primary_record_unavailable",
          type: "checkbox",
          label: "Primary Birth Record Unavailable or Late-Registered",
          description:
            "A sibling's birth certificate cannot be obtained, was registered late, or has errors.",
        },
        {
          key: "name_change_any_party",
          type: "checkbox",
          label: "Name Change or Identity Discrepancy",
          description: "Different names or spellings across birth records, CNICs and passports.",
        },
      ],
    },
    {
      groupName: "Beneficiary Family (Derivatives)",
      fields: [
        {
          key: "f4_derivative_spouse",
          type: "checkbox",
          label: "Beneficiary's Spouse Will Immigrate",
          description: "The beneficiary is married and the spouse will come as a derivative.",
        },
        {
          key: "prior_marriage_beneficiary",
          type: "checkbox",
          label: "Beneficiary Was Previously Married",
          description: "Proof that the beneficiary's earlier marriage ended is needed.",
        },
        {
          key: "has_children",
          type: "checkbox",
          label: "Unmarried Children Under 21 Will Immigrate",
          description: "The beneficiary's unmarried children under 21 will come as derivatives.",
        },
        {
          key: "f4_derivative_child_16_or_older",
          type: "checkbox",
          label: "A Derivative Child Is 16 or Older",
          description: "Police certificates are needed for derivative children aged 16 and older.",
          showIf: (flags) => flags.has_children === true,
        },
      ],
    },
  ],
};
