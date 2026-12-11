// F-4 Questionnaire Configuration
// Questions, base documents, decision rules, and eligibility answer derivation
// for the F-4 sibling immigrant visa category.

import type {
  QuestionnaireConfig,
  QuestionnaireQuestion,
  ConditionalDocument,
  DocumentDecisionRule,
  EligibilityDerivationMap,
} from "./types";

// QUESTIONS
export const F4_QUESTIONS: QuestionnaireQuestion[] = [
  // Q1 — Relationship type. Step 1.1 already screens legal eligibility;
  // this answer drives the relationship-specific document checklist.
  {
    id: "relationship_type",
    question: "How are the petitioner and the beneficiary related?",
    helper:
      "Choose the relationship used to qualify for the F-4 petition. The evidence differs for siblings through a common mother, common father, step-relationships, and qualifying adoptions.",
    options: [
      {
        label: "Full siblings — same mother and same father",
        value: "full",
      },
      {
        label: "Maternal half-siblings — same mother, different fathers",
        value: "half_mother",
      },
      {
        label: "Paternal half-siblings — same father, different mothers",
        value: "half_father",
      },
      {
        label: "Step-siblings — related through a parent's marriage",
        value: "step",
      },
      {
        label: "Adoptive siblings — the relationship depends on one or more adoptions",
        value: "adopted",
      },
    ],
  },

  // Q2 — Paternal half-sibling marriage records.
  {
    id: "paternal_parent_marriages",
    question:
      "Were both siblings born during a legally valid marriage between their father and their respective mothers?",
    helper:
      "For a paternal half-sibling petition, the evidence must establish each sibling's qualifying relationship to the common father. If either sibling was born outside marriage, additional legitimation or bona fide father-child relationship evidence may be needed.",
    visibleWhen: [{ questionId: "relationship_type", requiredValue: "half_father" }],
    options: [
      {
        label: "Yes, both siblings were born during a legally valid marriage",
        value: "both_married",
      },
      {
        label: "No, at least one sibling was born outside the father's marriage",
        value: "one_or_both_unmarried",
      },
      {
        label: "Not sure",
        value: "unsure",
      },
    ],
  },
  {
    id: "father_prior_marriages",
    question:
      "Did the father or either mother have an earlier marriage before the relevant marriage?",
    helper:
      "For a common-father claim, include evidence that any prior marriages of the father or either mother legally ended before the later marriage. If marriage dates overlap or the records are unclear, obtain individual legal review.",
    visibleWhen: [{ questionId: "relationship_type", requiredValue: "half_father" }],
    options: [
      {
        label: "Yes, there were earlier marriages",
        value: "yes",
      },
      {
        label: "No, there were no earlier marriages",
        value: "no",
      },
      {
        label: "Not sure",
        value: "unsure",
      },
    ],
  },
  {
    id: "paternal_marriage_termination",
    question:
      "Are official records available showing that all relevant earlier marriages legally ended before the later marriages?",
    helper:
      "Examples include civil divorce decrees, annulment records, or death certificates. A marriage overlap or missing termination record can raise a serious validity issue and should be reviewed by a qualified U.S. immigration attorney.",
    visibleWhen: [
      { questionId: "relationship_type", requiredValue: "half_father" },
      { questionId: "father_prior_marriages", requiredValue: "yes" },
    ],
    options: [
      {
        label: "Yes, official termination records are available",
        value: "yes",
      },
      {
        label: "No, one or more records are missing",
        value: "no",
      },
      {
        label: "The marriage dates may have overlapped",
        value: "overlap",
      },
      {
        label: "Not sure",
        value: "unsure",
      },
    ],
  },

  // Q3 — Unmarried paternal sibling: preserve the distinction between
  // legitimation and a bona fide father-child relationship.
  {
    id: "paternal_child_basis",
    question: "For each sibling born outside the father's marriage, which legal basis applies?",
    helper:
      "A sibling born outside marriage may qualify through legitimation under the applicable law (subject to the statutory age and legal-custody rules), or through proof that a bona fide father-child relationship existed while the child was unmarried and under 21. The facts and applicable law need individual review.",
    visibleWhen: [
      { questionId: "relationship_type", requiredValue: "half_father" },
      {
        questionId: "paternal_parent_marriages",
        requiredValue: "one_or_both_unmarried",
      },
    ],
    options: [
      {
        label: "The sibling was legitimated under applicable law before age 18",
        value: "legitimated",
      },
      {
        label:
          "A bona fide father-child relationship existed while the sibling was unmarried and under 21",
        value: "bona_fide",
      },
      {
        label: "Both legal bases may apply",
        value: "both",
      },
      {
        label: "Neither basis applies",
        value: "neither",
      },
      {
        label: "Not sure / needs legal review",
        value: "unsure",
      },
    ],
  },

  // Q4 — Step-sibling marriage and evidence.
  {
    id: "step_marriage_records",
    question: "Do you have the marriage certificate that created the step-sibling relationship?",
    helper:
      "The marriage certificate should identify the relevant parent and show when the marriage took place. For F-4 step-siblings, both the petitioner and beneficiary must have been under 18 when the relationship was established.",
    visibleWhen: [{ questionId: "relationship_type", requiredValue: "step" }],
    options: [
      {
        label: "Yes, the marriage certificate is available",
        value: "yes",
      },
      {
        label: "No, but it can be obtained",
        value: "can_get",
      },
      {
        label: "No, and obtaining it may be difficult",
        value: "no",
      },
      {
        label: "Not sure",
        value: "unsure",
      },
    ],
  },
  {
    id: "step_parent_prior_marriages",
    question:
      "Did either parent have an earlier marriage before the marriage that created the step-relationship?",
    helper:
      "Where applicable, obtain civil records showing that each earlier marriage legally ended before the step-creating marriage.",
    visibleWhen: [{ questionId: "relationship_type", requiredValue: "step" }],
    options: [
      {
        label: "Yes, one or both parents had an earlier marriage",
        value: "yes",
      },
      {
        label: "No, neither parent had an earlier marriage",
        value: "no",
      },
      {
        label: "Not sure",
        value: "unsure",
      },
    ],
  },
  {
    id: "step_prior_marriage_termination",
    question:
      "Do you have official records showing that the relevant earlier marriages legally ended?",
    helper:
      "Provide divorce, annulment, or death records as applicable. If the dates overlap or the legal validity of a marriage is uncertain, get legal review before filing.",
    visibleWhen: [
      { questionId: "relationship_type", requiredValue: "step" },
      { questionId: "step_parent_prior_marriages", requiredValue: "yes" },
    ],
    options: [
      {
        label: "Yes, the official records are available",
        value: "yes",
      },
      {
        label: "No, one or more records are missing",
        value: "no",
      },
      {
        label: "The marriage dates may have overlapped",
        value: "overlap",
      },
      {
        label: "Not sure",
        value: "unsure",
      },
    ],
  },
  {
    id: "step_marriage_ended",
    question: "Has the marriage that created the step-sibling relationship ended?",
    helper:
      "If the marriage ended through divorce, annulment, or death, do not assume the step-sibling relationship automatically continues. The legal effect depends on the facts and applicable precedent; obtain individual legal review and preserve evidence of the family relationship.",
    visibleWhen: [{ questionId: "relationship_type", requiredValue: "step" }],
    options: [
      {
        label: "No, the marriage is still legally valid",
        value: "intact",
      },
      {
        label: "Yes, the marriage ended",
        value: "ended",
      },
      {
        label: "Not sure",
        value: "unsure",
      },
    ],
  },
  {
    id: "step_continuing_evidence",
    question:
      "If the marriage ended, do you have evidence of an ongoing family relationship between the step-siblings?",
    helper:
      "Examples may include correspondence, calls, visits, photographs, shared family events, or financial support. This evidence does not by itself guarantee that the relationship remains qualifying; legal review is important.",
    visibleWhen: [
      { questionId: "relationship_type", requiredValue: "step" },
      { questionId: "step_marriage_ended", requiredValue: "ended" },
    ],
    options: [
      {
        label: "Yes, supporting evidence is available",
        value: "yes",
      },
      {
        label: "The relationship continues, but documented evidence is limited",
        value: "limited",
      },
      {
        label: "No continuing relationship",
        value: "no",
      },
      {
        label: "Not sure",
        value: "unsure",
      },
    ],
  },

  // Q5 — Adoption evidence.
  {
    id: "adoption_documents",
    question:
      "Do you have a final court adoption decree for each adoption relevant to the claimed sibling relationship?",
    helper:
      "A guardianship order, including a Pakistani guardianship (Wilayat) order, is not the same as a qualifying adoption for U.S. immigration purposes. A qualifying adoption generally must be completed before age 16, or before age 18 under the narrow natural-sibling exception.",
    visibleWhen: [{ questionId: "relationship_type", requiredValue: "adopted" }],
    options: [
      {
        label: "Yes, final court adoption decree(s) are available",
        value: "yes",
      },
      {
        label: "No, the document is a guardianship order or informal arrangement",
        value: "guardianship",
      },
      {
        label: "No, but a final adoption decree can be obtained",
        value: "can_get",
      },
      {
        label: "Not sure whether the document is a qualifying adoption",
        value: "unsure",
      },
    ],
  },
  {
    id: "adoption_age_exception",
    question: "Did each adoption meet the applicable age requirement?",
    helper:
      "The general rule is adoption before age 16. The narrow sibling exception can permit adoption before age 18 when the adoptee is the natural sibling of a child adopted by the same adoptive parent(s) before age 16. The exception has specific statutory conditions.",
    visibleWhen: [
      { questionId: "relationship_type", requiredValue: "adopted" },
      { questionId: "adoption_documents", requiredValue: "yes" },
    ],
    options: [
      {
        label: "Yes, each adoption was completed before age 16",
        value: "under_16",
      },
      {
        label:
          "An adoption was completed at age 16 or 17 and the narrow natural-sibling exception may apply",
        value: "sibling_exception",
      },
      {
        label: "One or more adoptions did not meet either age rule",
        value: "no",
      },
      {
        label: "Not sure",
        value: "unsure",
      },
    ],
  },
  {
    id: "adoption_custody_residence",
    question: "For each adopted sibling, are both required two-year periods established?",
    helper:
      "A qualifying adoption generally requires at least two years of legal custody and at least two years of joint residence with the adoptive parent. The periods are assessed separately and need not overlap.",
    visibleWhen: [
      { questionId: "relationship_type", requiredValue: "adopted" },
      { questionId: "adoption_documents", requiredValue: "yes" },
      {
        questionId: "adoption_age_exception",
        requiredValue: "under_16",
      },
    ],
    options: [
      {
        label: "Yes, both two-year requirements are met",
        value: "yes",
      },
      {
        label: "No, one or both requirements are not met",
        value: "no",
      },
      {
        label: "Not sure / needs legal review",
        value: "unsure",
      },
    ],
  },
  {
    id: "adoption_common_parent",
    question:
      "Do the petitioner and beneficiary both qualify as children of at least one common parent under U.S. immigration law?",
    helper:
      "An adoptive sibling claim must establish a qualifying common parent-child relationship for both siblings. The adoption exception and any termination of prior legal parent-child relationships can be legally complex.",
    visibleWhen: [{ questionId: "relationship_type", requiredValue: "adopted" }],
    options: [
      {
        label: "Yes, both siblings share a qualifying parent",
        value: "yes",
      },
      {
        label: "No",
        value: "no",
      },
      {
        label: "Not sure",
        value: "unsure",
      },
    ],
  },

  // Q6 — Civil record availability and identity consistency.
  {
    id: "primary_records_available",
    question:
      "Are both siblings' official birth certificates or other primary civil records available?",
    helper:
      "Birth certificates showing the common parent are the primary evidence for many sibling claims. If a record is unavailable, late-registered, or does not show the relevant parent, gather the available civil records, evidence of unavailability, and credible secondary evidence. Do not assume the case is automatically impossible.",
    options: [
      {
        label: "Yes, both primary records are available",
        value: "yes",
      },
      {
        label: "One or both records are unavailable or late-registered",
        value: "unavailable",
      },
      {
        label: "Not sure",
        value: "unsure",
      },
    ],
  },
  {
    id: "shared_parent_name_consistency",
    question: "Do the siblings' records show the shared parent's name and identity consistently?",
    helper:
      "Explain spelling variations, different names, or changes in the shared parent's name with legal name-change records and corroborating evidence. In Pakistan, a NADRA Family Registration Certificate (FRC) may be useful supporting evidence, but it does not guarantee USCIS acceptance.",
    options: [
      {
        label: "Yes, the shared parent's details are consistent",
        value: "match",
      },
      {
        label: "There are differences, but supporting evidence is available",
        value: "diff_proof",
      },
      {
        label: "There are differences and supporting evidence is not available yet",
        value: "diff_no_proof",
      },
      {
        label: "Not sure",
        value: "unsure",
      },
    ],
  },
  {
    id: "secondary_relationship_evidence",
    question:
      "If a primary civil record is missing or inconsistent, what supporting evidence can you obtain?",
    helper:
      "Depending on the relationship, useful evidence may include NADRA FRC/CRC records, school or medical records, religious records, affidavits from people with personal knowledge, name-change records, or an official record-unavailability letter. USCIS may request additional evidence, including DNA testing in appropriate cases.",
    visibleWhen: [{ questionId: "primary_records_available", requiredValue: "unavailable" }],
    options: [
      {
        label: "FRC or other NADRA family records",
        value: "nadra",
      },
      {
        label: "School, medical, religious, or other contemporaneous records",
        value: "contemporaneous",
      },
      {
        label: "Affidavits from people with personal knowledge",
        value: "affidavits",
      },
      {
        label: "Official record-unavailability evidence",
        value: "unavailability",
      },
      {
        label: "No supporting evidence is currently available",
        value: "none",
      },
    ],
  },
  {
    id: "name_change",
    question: "Has the petitioner, beneficiary, or shared parent legally changed their name?",
    helper:
      "Include legal name-change evidence where the names on birth certificates, marriage records, identity documents, or the I-130 differ.",
    options: [
      {
        label: "Yes, a legal name change occurred",
        value: "yes",
      },
      {
        label: "No",
        value: "no",
      },
      {
        label: "Not sure",
        value: "unsure",
      },
    ],
  },
  {
    id: "translations_available",
    question:
      "Are complete English translations available for all documents that are not in English?",
    helper:
      "Each foreign-language document submitted to USCIS must include a complete English translation and the translator's certification that the translation is complete and accurate and that the translator is competent to translate.",
    options: [
      {
        label: "Yes, complete certified translations are available",
        value: "yes",
      },
      {
        label: "Not yet, but translations can be prepared",
        value: "can_get",
      },
      {
        label: "No, translation arrangements are unclear",
        value: "no",
      },
      {
        label: "Not applicable — all documents are in English",
        value: "na",
      },
    ],
  },

  // Q7 — Later-stage civil / background documents.
  {
    id: "beneficiary_prior_marriages",
    question: "Has the beneficiary ever been married?",
    helper:
      "The beneficiary's full marital history will be needed for later immigrant-visa processing. Keep marriage, divorce, annulment, and former-spouse death records where applicable.",
    options: [
      {
        label: "Yes, the beneficiary has been married",
        value: "yes",
      },
      {
        label: "No, never married",
        value: "no",
      },
      {
        label: "Not sure",
        value: "unsure",
      },
    ],
  },
  {
    id: "military_service",
    question: "Has the beneficiary ever served in the military or armed forces of any country?",
    helper:
      "If yes, retain military service records and discharge documents for later consular processing, with English translations where required.",
    options: [
      {
        label: "Yes",
        value: "yes",
      },
      {
        label: "No",
        value: "no",
      },
      {
        label: "Not sure",
        value: "unsure",
      },
    ],
  },
  {
    id: "criminal_history",
    question:
      "Has the beneficiary ever been arrested, charged, convicted, or formally accused of an offense?",
    helper:
      "If yes, collect the available police and court records, including final dispositions and records for dismissed matters. An arrest or accusation does not automatically mean the beneficiary is inadmissible; the facts and applicable law must be reviewed.",
    options: [
      {
        label: "Yes",
        value: "yes",
      },
      {
        label: "No",
        value: "no",
      },
      {
        label: "Not sure",
        value: "unsure",
      },
    ],
  },
  {
    id: "prior_immigration_issues",
    question:
      "Has the beneficiary had a prior U.S. visa refusal, removal, deportation, fraud finding, or other significant immigration action?",
    helper:
      "Keep copies of prior visa decisions, refusal sheets, immigration filings, removal orders, and related correspondence. Routine refusals differ from fraud findings or removal-related inadmissibility; obtain legal review where applicable.",
    options: [
      {
        label: "Yes, there is a prior refusal or immigration action",
        value: "yes",
      },
      {
        label: "No",
        value: "no",
      },
      {
        label: "Not sure",
        value: "unsure",
      },
    ],
  },
];

// BASE DOCUMENTS — included for every F-4 document checklist.
export const F4_BASE_DOCUMENTS: ConditionalDocument[] = [
  // Required Now — I-130 / USCIS stage.
  {
    id: "doc_petitioner_citizenship",
    name: "Proof of the Petitioner's U.S. Citizenship",
    subtitle:
      "U.S. birth certificate, U.S. passport, Certificate of Naturalization, Certificate of Citizenship, or other accepted citizenship evidence",
    tag: "petitioner",
    guideUrl: "/guides",
    icon: "ShieldCheck",
    group: "Required Now",
    required: true,
  },
  {
    id: "doc_petitioner_birth_certificate",
    name: "Petitioner's Birth Certificate",
    subtitle:
      "Primary civil record used to establish the petitioner's relationship to the shared parent",
    tag: "petitioner",
    guideUrl: "/guides/birth-certificate-guide",
    icon: "ClipboardList",
    group: "Required Now",
    required: true,
  },
  {
    id: "doc_beneficiary_birth_certificate",
    name: "Beneficiary's Birth Certificate",
    subtitle:
      "Primary civil record used to establish the beneficiary's relationship to the shared parent",
    tag: "beneficiary",
    guideUrl: "/guides/birth-certificate-guide",
    icon: "ClipboardList",
    group: "Required Now",
    required: true,
  },

  // Required if Applicable.
  {
    id: "doc_translations",
    name: "Complete English Translations",
    subtitle:
      "Complete translations of non-English documents, with the translator's certification of completeness, accuracy, and competence",
    tag: "both",
    guideUrl: "/guides",
    icon: "Globe",
    group: "Required if Applicable",
    required: false,
  },
  {
    id: "doc_name_change",
    name: "Legal Name-Change Evidence",
    subtitle:
      "Marriage certificates, court orders, or other civil records explaining name differences for either sibling or the shared parent",
    tag: "both",
    guideUrl: "/guides",
    icon: "BadgeCheck",
    group: "Required if Applicable",
    required: false,
  },
  {
    id: "doc_frc",
    name: "NADRA Family Registration Certificate (FRC)",
    subtitle:
      "Supporting family record that may corroborate the family relationship or help explain discrepancies; it does not automatically replace every required civil record",
    tag: "both",
    guideUrl: "/guides/nadra-frc-guide",
    icon: "Users",
    group: "Required if Applicable",
    required: false,
  },

  // Gather Now for Later — NVC / consular stage.
  {
    id: "doc_beneficiary_passport",
    name: "Beneficiary's Valid Passport",
    subtitle:
      "Obtain or renew the beneficiary's passport in preparation for NVC and consular processing",
    tag: "beneficiary",
    guideUrl: "/guides/passport-guide",
    icon: "BookOpen",
    group: "Gather Now for Later",
    required: false,
  },
  {
    id: "doc_beneficiary_birth_record_later",
    name: "Additional Beneficiary Civil Records",
    subtitle:
      "Keep original or certified civil records and any supporting identity records available for later NVC and interview processing",
    tag: "beneficiary",
    guideUrl: "/guides",
    icon: "Files",
    group: "Gather Now for Later",
    required: false,
  },
  {
    id: "doc_passport_photos",
    name: "Passport-Style Photographs",
    subtitle: "Photographs will be needed later under the immigrant-visa and consular instructions",
    tag: "beneficiary",
    guideUrl: "/guides",
    icon: "Camera",
    group: "Gather Now for Later",
    required: false,
  },
];

// DECISION RULES — questionnaire answers → conditional documents.
export const F4_DECISION_RULES: DocumentDecisionRule[] = [
  // Paternal half-siblings: marriage records and termination of prior marriages.
  {
    questionId: "relationship_type",
    triggerValue: "half_father",
    documents: [
      {
        id: "doc_paternal_marriage_certificates",
        name: "Father's Marriage Certificates",
        subtitle:
          "Marriage certificates for the father's marriages to each sibling's mother, as applicable",
        tag: "both",
        guideUrl: "/guides/nikah-nama-guide",
        icon: "FileCheck",
        group: "Required if Applicable",
        required: true,
      },
    ],
  },
  {
    questionId: "father_prior_marriages",
    triggerValue: "yes",
    documents: [
      {
        id: "doc_paternal_prior_marriage_termination",
        name: "Termination Records for Prior Marriages",
        subtitle:
          "Civil divorce decrees, annulment records, or death certificates for relevant earlier marriages of the father or either mother",
        tag: "both",
        guideUrl: "/guides",
        icon: "Scale",
        group: "Required if Applicable",
        required: true,
      },
    ],
  },
  {
    questionId: "paternal_child_basis",
    triggerValue: "legitimated",
    documents: [
      {
        id: "doc_legitimation",
        name: "Evidence of Legitimation",
        subtitle:
          "Civil records or other primary evidence establishing legitimation under the applicable law before the statutory age limit, including legal-custody requirements where applicable",
        tag: "both",
        guideUrl: "/guides",
        icon: "FileCheck",
        group: "Required if Applicable",
        required: true,
      },
    ],
  },
  {
    questionId: "paternal_child_basis",
    triggerValue: "bona_fide",
    documents: [
      {
        id: "doc_bona_fide_father_child",
        name: "Evidence of a Bona Fide Father-Child Relationship",
        subtitle:
          "Contemporaneous evidence of the father's active concern for the child's support, instruction, and general welfare while the child was unmarried and under 21",
        tag: "both",
        guideUrl: "/guides",
        icon: "Users",
        group: "Required if Applicable",
        required: true,
      },
    ],
  },
  {
    questionId: "paternal_child_basis",
    triggerValue: "both",
    documents: [
      {
        id: "doc_legitimation",
        name: "Evidence of Legitimation",
        subtitle:
          "Civil records or other primary evidence establishing legitimation under the applicable law, including legal-custody requirements where applicable",
        tag: "both",
        guideUrl: "/guides",
        icon: "FileCheck",
        group: "Required if Applicable",
        required: true,
      },
      {
        id: "doc_bona_fide_father_child",
        name: "Evidence of a Bona Fide Father-Child Relationship",
        subtitle:
          "Contemporaneous evidence of the father's active concern for the child's support, instruction, and general welfare",
        tag: "both",
        guideUrl: "/guides",
        icon: "Users",
        group: "Required if Applicable",
        required: true,
      },
    ],
  },

  // Step-siblings.
  {
    questionId: "relationship_type",
    triggerValue: "step",
    documents: [
      {
        id: "doc_step_creating_marriage",
        name: "Marriage Certificate Creating the Step-Relationship",
        subtitle:
          "Marriage certificate showing the marriage through which the step-sibling relationship was established; both siblings must have been under 18 at that time",
        tag: "both",
        guideUrl: "/guides/nikah-nama-guide",
        icon: "HeartHandshake",
        group: "Required if Applicable",
        required: true,
      },
    ],
  },
  {
    questionId: "step_parent_prior_marriages",
    triggerValue: "yes",
    documents: [
      {
        id: "doc_step_prior_marriage_termination",
        name: "Termination Records for Parents' Prior Marriages",
        subtitle:
          "Divorce, annulment, or death records establishing that relevant prior marriages ended before the step-creating marriage",
        tag: "both",
        guideUrl: "/guides",
        icon: "Scale",
        group: "Required if Applicable",
        required: true,
      },
    ],
  },
  {
    questionId: "step_marriage_ended",
    triggerValue: "ended",
    documents: [
      {
        id: "doc_step_relationship_legal_review",
        name: "Records Concerning the End of the Step-Creating Marriage",
        subtitle:
          "Divorce, annulment, or death records, plus evidence of the step-siblings' continuing family relationship where relevant; obtain legal review because continuation is not automatic",
        tag: "both",
        guideUrl: "/guides",
        icon: "FileText",
        group: "Required if Applicable",
        required: true,
      },
    ],
  },

  // Adoptive siblings.
  {
    questionId: "relationship_type",
    triggerValue: "adopted",
    documents: [
      {
        id: "doc_adoption_decree",
        name: "Final Adoption Decree(s)",
        subtitle:
          "Court-issued final adoption decree(s) for each adoption relied on to establish the qualifying common-parent relationship",
        tag: "both",
        guideUrl: "/guides",
        icon: "Gavel",
        group: "Required if Applicable",
        required: true,
      },
      {
        id: "doc_adoption_custody_residence",
        name: "Legal Custody and Joint Residence Evidence",
        subtitle:
          "Records establishing at least two years of legal custody and at least two years of joint residence for each adopted sibling, assessed separately",
        tag: "both",
        guideUrl: "/guides",
        icon: "Home",
        group: "Required if Applicable",
        required: true,
      },
    ],
  },

  // Record availability and discrepancies.
  {
    questionId: "primary_records_available",
    triggerValue: "unavailable",
    documents: [
      {
        id: "doc_secondary_relationship_evidence",
        name: "Secondary Relationship Evidence",
        subtitle:
          "Credible supporting records such as NADRA family records, school, medical, religious, or contemporaneous records, and affidavits where appropriate",
        tag: "both",
        guideUrl: "/guides",
        icon: "Files",
        group: "Required if Applicable",
        required: true,
      },
      {
        id: "doc_record_unavailability",
        name: "Official Record-Unavailability Evidence",
        subtitle:
          "Official letter or other reliable evidence explaining why the primary civil record cannot be obtained, where available",
        tag: "both",
        guideUrl: "/guides",
        icon: "FileWarning",
        group: "Required if Applicable",
        required: true,
      },
    ],
  },
  {
    questionId: "shared_parent_name_consistency",
    triggerValue: "diff_proof",
    documents: [
      {
        id: "doc_shared_parent_name_discrepancy",
        name: "Shared Parent Name-Discrepancy Evidence",
        subtitle:
          "FRC, legal name-change records, and other civil or contemporaneous records explaining differences in the shared parent's name or identity",
        tag: "both",
        guideUrl: "/guides/nadra-frc-guide",
        icon: "BadgeCheck",
        group: "Required if Applicable",
        required: true,
      },
    ],
  },
  {
    questionId: "shared_parent_name_consistency",
    triggerValue: "diff_no_proof",
    documents: [
      {
        id: "doc_shared_parent_name_discrepancy",
        name: "Evidence to Resolve Shared Parent Name Differences",
        subtitle:
          "Obtain an FRC, legal name-change records, or other reliable civil evidence explaining the difference before filing",
        tag: "both",
        guideUrl: "/guides/nadra-frc-guide",
        icon: "BadgeCheck",
        group: "Required if Applicable",
        required: true,
      },
    ],
  },
  {
    questionId: "name_change",
    triggerValue: "yes",
    documents: [
      {
        id: "doc_legal_name_change",
        name: "Legal Name-Change Records",
        subtitle:
          "Marriage certificates, court orders, or other official records connecting prior and current names",
        tag: "both",
        guideUrl: "/guides",
        icon: "BadgeCheck",
        group: "Required if Applicable",
        required: true,
      },
    ],
  },

  // Later-stage beneficiary documents.
  {
    questionId: "beneficiary_prior_marriages",
    triggerValue: "yes",
    documents: [
      {
        id: "doc_beneficiary_marriage_history",
        name: "Beneficiary's Marriage and Termination Records",
        subtitle:
          "Marriage certificates and, where applicable, divorce, annulment, or former-spouse death records for later consular processing",
        tag: "beneficiary",
        guideUrl: "/guides",
        icon: "FileText",
        group: "Gather Now for Later",
        required: false,
      },
    ],
  },
  {
    questionId: "military_service",
    triggerValue: "yes",
    documents: [
      {
        id: "doc_military_records",
        name: "Military Service Records",
        subtitle:
          "Complete military service and discharge records, with English translations where required",
        tag: "beneficiary",
        guideUrl: "/guides",
        icon: "ShieldCheck",
        group: "Gather Now for Later",
        required: false,
      },
    ],
  },
  {
    questionId: "criminal_history",
    triggerValue: "yes",
    documents: [
      {
        id: "doc_court_records",
        name: "Court and Disposition Records",
        subtitle:
          "Certified records for arrests, charges, convictions, and final dispositions, including dismissed matters where records are available",
        tag: "beneficiary",
        guideUrl: "/guides",
        icon: "Scale",
        group: "Required if Applicable",
        required: true,
      },
      {
        id: "doc_police_records",
        name: "Police Records and Disposition Letters",
        subtitle:
          "Official police records or letters documenting the incident and its final disposition, as applicable",
        tag: "beneficiary",
        guideUrl: "/guides",
        icon: "FileText",
        group: "Required if Applicable",
        required: false,
      },
    ],
  },
  {
    questionId: "prior_immigration_issues",
    triggerValue: "yes",
    documents: [
      {
        id: "doc_prior_immigration_records",
        name: "Prior U.S. Immigration Records",
        subtitle:
          "Prior visa decisions, refusal sheets, immigration applications, removal or deportation orders, and related correspondence",
        tag: "beneficiary",
        guideUrl: "/guides",
        icon: "FolderOpen",
        group: "Required if Applicable",
        required: true,
      },
    ],
  },
];

// ELIGIBILITY DERIVATION MAP
// Maps Step 1.1 answers to questionnaire answers to avoid asking the same
// questions twice. Multi-select q3s1 is deliberately not mapped because the
// current derive signature accepts a single string, not a string array.
export const F4_ELIGIBILITY_DERIVATION_MAP: EligibilityDerivationMap = [
  // Relationship type.
  {
    eligibilityQuestId: "q2",
    eligibilityScreenId: "q2s1",
    derive: (val) => {
      if (["full", "half_mother", "half_father", "step", "adopted"].includes(val)) {
        return { relationship_type: val };
      }
      return {};
    },
  },

  // Paternal half-sibling facts.
  {
    eligibilityQuestId: "q2",
    eligibilityScreenId: "q2s2",
    derive: (val) => {
      if (val === "yes") return { paternal_parent_marriages: "both_married" };
      if (val === "no") {
        return { paternal_parent_marriages: "one_or_both_unmarried" };
      }
      if (val === "unsure") return { paternal_parent_marriages: "unsure" };
      return {};
    },
  },
  {
    eligibilityQuestId: "q2",
    eligibilityScreenId: "q2s2b",
    derive: (val) => {
      if (val === "yes" || val === "none") {
        return { father_prior_marriages: val === "none" ? "no" : "yes" };
      }
      if (val === "no") {
        return {
          father_prior_marriages: "yes",
          paternal_marriage_termination: "overlap",
        };
      }
      if (val === "unsure") return { father_prior_marriages: "unsure" };
      return {};
    },
  },
  {
    eligibilityQuestId: "q2",
    eligibilityScreenId: "q2s2c",
    derive: (val) => {
      if (val === "overlapping") {
        return { paternal_marriage_termination: "overlap" };
      }
      if (val === "no_overlap") {
        return { paternal_marriage_termination: "yes" };
      }
      if (val === "unsure") {
        return { paternal_marriage_termination: "unsure" };
      }
      return {};
    },
  },
  {
    eligibilityQuestId: "q2",
    eligibilityScreenId: "q2s3",
    derive: (val) => {
      if (val === "legitimated") return { paternal_child_basis: "legitimated" };
      if (val === "bona_fide") return { paternal_child_basis: "bona_fide" };
      if (val === "no") return { paternal_child_basis: "neither" };
      if (val === "unsure") return { paternal_child_basis: "unsure" };
      return {};
    },
  },

  // Step-sibling facts.
  // q2s4 asks whether the step-creating marriage occurred before the
  // required age threshold. It does not ask whether the certificate is
  // available, so it is intentionally not mapped to step_marriage_records.
  {
    eligibilityQuestId: "q2",
    eligibilityScreenId: "q2s4b",
    derive: (val) => {
      if (val === "intact") return { step_marriage_ended: "intact" };
      if (val === "ended_continuing") return { step_marriage_ended: "ended" };
      if (val === "ended_no_relationship") {
        return {
          step_marriage_ended: "ended",
          step_continuing_evidence: "no",
        };
      }
      if (val === "unsure") return { step_marriage_ended: "unsure" };
      return {};
    },
  },
  {
    eligibilityQuestId: "q2",
    eligibilityScreenId: "q2s4c",
    derive: (val) => {
      if (val === "yes") return { step_continuing_evidence: "yes" };
      if (val === "relationship_no_evidence") {
        return { step_continuing_evidence: "limited" };
      }
      if (val === "unsure") return { step_continuing_evidence: "unsure" };
      return {};
    },
  },

  // Adoption facts.
  {
    eligibilityQuestId: "q2",
    eligibilityScreenId: "q2s5",
    derive: (val) => {
      if (val === "yes" || val === "sibling_exception") {
        return {
          adoption_documents: "yes",
          adoption_age_exception: val === "sibling_exception" ? "sibling_exception" : "under_16",
        };
      }
      if (val === "unsure") {
        return {
          adoption_documents: "unsure",
          adoption_age_exception: "unsure",
        };
      }
      return {};
    },
  },
  {
    eligibilityQuestId: "q2",
    eligibilityScreenId: "q2s5b",
    derive: (val) => {
      if (val === "yes") return { adoption_custody_residence: "yes" };
      if (val === "no") return { adoption_custody_residence: "no" };
      if (val === "unsure") return { adoption_custody_residence: "unsure" };
      return {};
    },
  },
  {
    eligibilityQuestId: "q2",
    eligibilityScreenId: "q2s5c",
    derive: (val) => {
      if (val === "yes") return { adoption_common_parent: "yes" };
      if (val === "no") return { adoption_common_parent: "no" };
      if (val === "unsure") return { adoption_common_parent: "unsure" };
      return {};
    },
  },
  {
    eligibilityQuestId: "q2",
    eligibilityScreenId: "q2s5d",
    derive: (val) => {
      if (val === "yes") return { adoption_documents: "yes" };
      if (val === "no") return { adoption_documents: "guardianship" };
      if (val === "unsure") return { adoption_documents: "unsure" };
      return {};
    },
  },

  // Primary records and shared-parent name consistency.
  {
    eligibilityQuestId: "q3",
    eligibilityScreenId: "q3s2",
    derive: (val) => {
      if (val === "match") {
        return { shared_parent_name_consistency: "match" };
      }
      if (val === "diff_proof") {
        return { shared_parent_name_consistency: "diff_proof" };
      }
      if (val === "diff_no_proof") {
        return { shared_parent_name_consistency: "diff_no_proof" };
      }
      if (val === "unsure") {
        return { shared_parent_name_consistency: "unsure" };
      }
      return {};
    },
  },
  {
    eligibilityQuestId: "q3",
    eligibilityScreenId: "q3s4",
    derive: (val) => {
      if (val === "yes") return { translations_available: "yes" };
      if (val === "can_get") return { translations_available: "can_get" };
      if (val === "no") return { translations_available: "no" };
      if (val === "na") return { translations_available: "na" };
      return {};
    },
  },

  // Criminal-history screening.
  {
    eligibilityQuestId: "q4",
    eligibilityScreenId: "q4s2",
    derive: (val) => {
      if (val === "yes") return { criminal_history: "yes" };
      if (val === "no") return { criminal_history: "no" };
      if (val === "unsure") return { criminal_history: "unsure" };
      return {};
    },
  },
];

// FULL CONFIGURATION EXPORT
export const F4_QUESTIONNAIRE_CONFIG: QuestionnaireConfig = {
  id: "f4-doc-questionnaire",
  title: "F-4",
  subtitle:
    "Answer a few questions so we can prepare a document checklist for your sibling's F-4 case. Your relationship type determines which records are needed to establish the qualifying sibling relationship.",
  questions: F4_QUESTIONS,
  baseDocuments: F4_BASE_DOCUMENTS,
  decisionRules: F4_DECISION_RULES,
  eligibilityDerivationMap: F4_ELIGIBILITY_DERIVATION_MAP,
};
