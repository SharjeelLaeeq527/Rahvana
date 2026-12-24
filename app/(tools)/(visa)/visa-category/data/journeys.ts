import {
  ir1journeyHref,
  ir5journeyHref,
  ir2journeyHref,
  f4journeyHref,
  f1journeyHref,
} from "@/lib/constants/routes";

export const JOURNEY_SLUGS = ["ir-1", "ir-5", "ir-2", "f-4", "f-1"] as const;

export type JourneySlug = (typeof JOURNEY_SLUGS)[number];

export function isJourneySlug(slug: string): slug is JourneySlug {
  return (JOURNEY_SLUGS as readonly string[]).includes(slug);
}

export type JourneyCategory = "Family" | "Work" | "Nonimmigrant";

export interface ExplorerJourneyCard {
  slug?: JourneySlug;
  code: string;
  title: string;
  audience: string;
  category: JourneyCategory;
  summary: string;
  timeline: string;
  successRate: string;
  status: "Live" | "Coming soon";
  featured?: boolean;
  href?: string;
  image: string;
  highlights: string[];
}

export interface JourneyFact {
  label: string;
  value: string;
}

export interface JourneyStep {
  stage: string;
  title: string;
  summary: string;
  detail: string;
  metric: string;
  duration: string;
  outcome: string;
  rahvanaSupport: string;
}

export interface JourneyCallout {
  eyebrow: string;
  title: string;
  body: string;
}

export interface JourneyPreparationCategory {
  title: string;
  description: string;
  icon: "relationship" | "financial" | "identity" | "forms" | "interview" | "arrival" | "education";
}

export interface JourneySupportingResource {
  title: string;
  description: string;
}

export interface JourneyDetailContent {
  slug: JourneySlug;
  code: string;
  title: string;
  subtitle: string;
  summary: string;
  heroEyebrow: string;
  heroImage: string;
  heroOverlay: string;
  quickFacts: JourneyFact[];
  timeline: JourneyStep[];
  preparationHeading: string;
  preparationDescription: string;
  preparationCategories: JourneyPreparationCategory[];
  supportingResources: JourneySupportingResource[];
  evidence: string[];
  checklist: string[];
  callout: JourneyCallout;
  ctaPrimary: { label: string; href: string };
  ctaSecondary: { label: string; href: string };
}

export const EXPLORER_CARDS: ExplorerJourneyCard[] = [
  {
    slug: "ir-1",
    code: "IR-1 / CR-1",
    title: "Spouse Visa",
    audience: "Spouse of a U.S. citizen",
    category: "Family",
    summary:
      "Immediate-relative pathway for couples building a life together in the United States.",
    timeline: "12 - 18 months",
    successRate: "92%",
    status: "Live",
    featured: true,
    href: "/visa-category/ir-1",
    image: "/assets/images/ir1-doc-vault-image.jpg",
    highlights: ["Immediate relative", "Consular processing", "Work authorization on arrival"],
  },
  {
    slug: "ir-5",
    code: "IR-5",
    title: "Parent Visa",
    audience: "Parent of a U.S. citizen age 21+",
    category: "Family",
    summary:
      "Dedicated parent sponsorship track with clear document requirements and a stable immediate-relative structure.",
    timeline: "15 - 22 months",
    successRate: "96%",
    status: "Live",
    featured: true,
    href: "/visa-category/ir-5",
    image: "/assets/images/ir5-doc-vault-image.png",
    highlights: ["Age 21+ petitioner", "No annual quota", "Permanent residency outcome"],
  },
  {
    slug: "ir-2",
    code: "IR-2 / CR-2",
    title: "Child Visa",
    audience: "Unmarried child under 21 of a U.S. citizen",
    category: "Family",
    summary:
      "Immediate-relative pathway for a qualifying child of a U.S. citizen to immigrate to the United States.",
    timeline: "Varies by case",
    successRate: "--",
    status: "Live",
    featured: true,
    href: "/visa-category/ir-2",
    image: "/assets/images/ir2-doc-vault-image.jpg",
    highlights: [
      "Unmarried child under 21",
      "Immediate relative",
      "Separate petition for each child",
    ],
  },
  {
    slug: "f-4",
    code: "F-4",
    title: "Sibling Visa",
    audience: "Brother or sister of a U.S. citizen age 21+",
    category: "Family",
    summary:
      "Family preference pathway for brothers and sisters of U.S. citizens, with a spouse and children able to come as derivatives.",
    timeline: "Priority date based",
    successRate: "--",
    status: "Live",
    featured: true,
    href: "/visa-category/f-4",
    image: "/assets/images/f4-sbilings.png",
    highlights: ["Age 21+ petitioner", "Priority date wait", "Spouse and children can join"],
  },
  {
    slug: "f-1",
    code: "F-1",
    title: "Student Visa",
    audience: "International students accepted by a U.S. academic institution",
    category: "Nonimmigrant",
    summary:
      "Nonimmigrant visa pathway for international students pursuing full-time academic studies at an eligible U.S. school, with an approved Form I-20 and required student visa documentation.",
    timeline: "School and visa processing based",
    successRate: "--",
    status: "Live",
    featured: true,
    href: "/visa-category/f-1",
    image: "/assets/images/f1-student-visa.png",
    highlights: ["U.S. school admission", "Form I-20 and SEVIS fee", "DS-160 and visa interview"],
  },
  {
    code: "K-1",
    title: "Fiance(e) Route",
    audience: "Engaged couples",
    category: "Family",
    summary:
      "Future family pathway for couples planning to marry after arrival in the United States.",
    timeline: "Coming soon",
    successRate: "--",
    status: "Coming soon",
    image: "/assets/images/k1_fiance_visa.png",
    highlights: ["Planned release", "Marriage-based", "Pre-marriage planning"],
  },
];

export const JOURNEY_DETAILS: Record<JourneySlug, JourneyDetailContent> = {
  "ir-1": {
    slug: "ir-1",
    code: "IR-1 / CR-1",
    title: "IR-1 Visa Journey",
    subtitle: "Spouse of a U.S. citizen",
    summary:
      "A focused, immediate-relative pathway for spouses pursuing lawful permanent residency through consular processing.",
    heroEyebrow: "Family-based journey",
    heroImage: "/assets/images/ir1-doc-vault-image.jpg",
    heroOverlay: "linear-gradient(180deg, rgba(4, 67, 73, 0.12) 0%, rgba(4, 67, 73, 0.72) 100%)",
    quickFacts: [
      { label: "Green card type", value: "10-year if married 2+ years" },
      { label: "Est. total time", value: "22 - 31 months" },
      { label: "Work authorization", value: "Immediate" },
      { label: "Stay limit", value: "Indefinite" },
    ],
    timeline: [
      {
        stage: "Stage 1",
        title: "USCIS Petition (I-130)",
        summary:
          "The U.S. citizen spouse files the petition and establishes the legal marriage relationship.",
        detail:
          "This is the foundation of the case. Clean civil records, matching names, and strong bona fide marriage evidence reduce avoidable delays.",
        metric: "Typical duration: 12 - 18 months",
        duration: "12 - 18 months",
        outcome:
          "A USCIS decision that recognizes the qualifying marriage and moves the case to the National Visa Center.",
        rahvanaSupport:
          "Rahvana starts with eligibility screens, builds the Pakistan-specific document checklist, guides I-130/I-130A preparation, and keeps evidence uploads organized before USCIS submission.",
      },
      {
        stage: "Stage 2",
        title: "NVC Processing",
        summary:
          "The National Visa Center collects fees, civil documents, and the affidavit of support.",
        detail:
          "The pacing here is usually driven by document completeness. Organize translations, tax records, and the DS-260 before you upload anything.",
        metric: "Focus: financial and civil documentation",
        duration: "2 - 3 months after USCIS approval",
        outcome:
          "Documentarily qualified status once fees, DS-260, civil documents, and financial support are accepted.",
        rahvanaSupport:
          "Rahvana helps users access CEAC, prepare DS-260 answers, scan civil documents, calculate sponsorship needs, gather financial evidence, and run a final NVC quality check before submission.",
      },
      {
        stage: "Stage 3",
        title: "Consular Interview",
        summary: "The foreign spouse attends the embassy interview in their home country.",
        detail:
          "This is the final adjudication moment before visa issuance. Rehearse answers, carry originals, and keep your civil file neatly labeled.",
        metric: "Location: home-country embassy or consulate",
        duration: "8 - 10 months after DQ",
        outcome: "Visa approval, administrative processing, or a request for additional evidence.",
        rahvanaSupport:
          "Rahvana tracks the medical exam, police certificate, courier registration, original-document packet, interview practice, and the final interview-day checklist.",
      },
      // {
      //   stage: "Stage 4",
      //   title: "U.S. Entry and Green Card",
      //   summary:
      //     "The spouse enters the United States and receives permanent resident status on arrival.",
      //   detail:
      //     "The passport stamp acts as temporary proof of residency and the green card is mailed to the U.S. address after arrival processing.",
      //   metric: "Outcome: 10-year permanent residency",
      //   duration: "Green card typically follows after U.S. entry",
      //   outcome:
      //     "The spouse enters as a permanent resident and can begin life and work in the United States.",
      //   rahvanaSupport:
      //     "Rahvana records the interview outcome, unlocks the correct next steps for approval or 221(g), tracks visa issuance or post-interview review, and keeps delivery and arrival tasks visible.",
      // },
    ],
    preparationHeading: "What Couples Need Along the Spouse Visa Journey",
    preparationDescription:
      "IR-1/CR-1 cases depend on clean marriage records, strong relationship evidence, sponsor financial proof, and interview-ready civil documents. Rahvana keeps each requirement tied to the correct stage so couples know what to prepare before USCIS, NVC, and the consular interview.",
    preparationCategories: [
      {
        title: "Relationship Evidence",
        description:
          "Proof that the marriage is genuine, ongoing, and supported by shared history, communication, photos, and life records.",
        icon: "relationship",
      },
      {
        title: "Financial Evidence",
        description:
          "Sponsor income records, tax transcripts, and support documents needed to show the household can meet financial requirements.",
        icon: "financial",
      },
      {
        title: "Civil & Identity Documents",
        description:
          "Marriage certificates, passports, birth records, translations, and identity documents that establish eligibility.",
        icon: "identity",
      },
      {
        title: "Government Forms",
        description:
          "I-130, DS-260, affidavit of support, and stage-specific submissions that must stay consistent across the journey.",
        icon: "forms",
      },
      {
        title: "Interview Preparation",
        description:
          "Original documents, appointment letters, medical exam readiness, and relationship timeline preparation for the consular interview.",
        icon: "interview",
      },
      // {
      //   title: "Arrival & Post-Approval Documents",
      //   description:
      //     "Visa packet, immigrant fee, U.S. address readiness, and proof of permanent residence after entry.",
      //   icon: "arrival",
      // },
    ],
    supportingResources: [
      {
        title: "Relationship proof organizer",
        description:
          "Group marriage evidence by time period and proof type before the case is reviewed.",
      },
      {
        title: "NVC upload checklist",
        description: "Track civil documents, sponsor records, and translations before submission.",
      },
    ],
    evidence: [
      "Joint bank statements and evidence of financial co-mingling",
      "Lease agreements, utility bills, or home ownership records",
      "Sworn affidavits from family and friends who know the couple",
      "Photos, travel logs, and communication history that show an ongoing marriage",
    ],
    checklist: [
      "Civil marriage certificate and any required translations",
      "U.S. citizen spouse proof of citizenship",
      "Form I-130 package with consistent names and dates",
      "Affidavit of support and supporting tax transcripts",
      "Medical exam and interview letter before the embassy stage",
    ],
    callout: {
      eyebrow: "Expert tip",
      title: "IR-1 is cleaner than CR-1 when the marriage is already two years old.",
      body: "If the marriage is under two years at issuance, the case can land in CR-1 territory and later require removal of conditions. Planning the timing carefully can change the experience at the finish line.",
    },
    ctaPrimary: {
      label: "Start IR-1 assessment",
      href: ir1journeyHref,
    },
    ctaSecondary: {
      label: "Talk to an expert",
      href: "/book-consultation",
    },
  },
  "ir-5": {
    slug: "ir-5",
    code: "IR-5",
    title: "IR-5 Parent Visa Journey",
    subtitle: "Parent of a U.S. citizen age 21+",
    summary:
      "A direct immediate-relative route for parents who qualify under U.S. citizen sponsorship and consular processing.",
    heroEyebrow: "Immediate relative category",
    heroImage: "/assets/images/ir5-doc-vault-image.png",
    heroOverlay: "linear-gradient(180deg, rgba(4, 67, 73, 0.08) 0%, rgba(48, 63, 63, 0.74) 100%)",
    quickFacts: [
      { label: "Petitioner age", value: "U.S. citizen 21+" },
      { label: "Relationship type", value: "Parent of U.S. citizen" },
      { label: "Financial support", value: "I-864 / 125% FPL" },
      { label: "Quota", value: "No annual cap" },
    ],
    timeline: [
      {
        stage: "Stage 1",
        title: "Confirm eligibility and file I-130",
        summary: "The U.S. citizen child confirms age and citizenship, then files for the parent.",
        detail:
          "The core question is the legal parent-child relationship. Birth records, adoption records, or stepparent proof should be aligned before filing.",
        metric: "Petitioner must be at least 21",
        duration: "12 - 18 months",
        outcome: "A USCIS decision confirming the qualifying parent-child relationship.",
        rahvanaSupport:
          "Rahvana helps confirm petitioner age, citizenship proof, and parent-child records before the I-130 packet is assembled.",
      },
      {
        stage: "Stage 2",
        title: "NVC document review",
        summary: "Fees, Form DS-260, and the affidavit of support move through the NVC workflow.",
        detail:
          "The parent case often moves quickly when tax transcripts, income evidence, and civil records are ready at the same time.",
        metric: "Focus: I-864 and civil evidence",
        duration: "2 - 3 months after USCIS approval",
        outcome:
          "NVC accepts the sponsor and parent documents and places the case in line for interview scheduling.",
        rahvanaSupport:
          "Rahvana separates sponsor financial proof from parent civil records and keeps each required upload tied to the NVC stage.",
      },
      {
        stage: "Stage 3",
        title: "Medical exam and embassy interview",
        summary: "The parent attends the medical appointment and interview in the home country.",
        detail:
          "Carry originals, translations, and proof of family relationship. If the parent has a complex history, organize the file around dates and documents.",
        metric: "Location: embassy or consulate",
        duration: "8 - 10 months after DQ",
        outcome:
          "The parent receives an interview decision or clear instructions for any missing items.",
        rahvanaSupport:
          "Rahvana creates an interview-ready file, tracks medical and police certificate timing, and highlights documents the parent should carry.",
      },
      // {
      //   stage: "Stage 4",
      //   title: "Arrival in the United States",
      //   summary:
      //     "The parent enters the U.S. as a permanent resident and continues life with the family.",
      //   detail:
      //     "The immigrant packet and passport stay with the traveler. After arrival, the green card arrives by mail to the U.S. address.",
      //   metric: "Outcome: permanent residency",
      //   duration: "Green card typically follows after U.S. entry",
      //   outcome:
      //     "The parent enters the United States as a permanent resident with post-arrival tasks clearly defined.",
      //   rahvanaSupport:
      //     "Rahvana keeps final travel, immigrant fee, U.S. address, and post-approval document tasks organized through arrival.",
      // },
    ],
    preparationHeading: "What Families Need Along the Parent Visa Journey",
    preparationDescription:
      "IR-5 cases depend on proving the U.S. citizen child's age, citizenship, parent-child relationship, sponsor financial support, and the parent's civil documents. Rahvana organizes these requirements by stage so families can prepare the right proof before USCIS, NVC, and the embassy interview.",
    preparationCategories: [
      {
        title: "Parent-Child Relationship Proof",
        description:
          "Birth, adoption, or step-parent records that establish the legal relationship between the U.S. citizen child and parent.",
        icon: "relationship",
      },
      {
        title: "Sponsor Financial Evidence",
        description:
          "Tax transcripts, income documents, and affidavit of support materials showing the sponsor meets support requirements.",
        icon: "financial",
      },
      {
        title: "Civil & Identity Documents",
        description:
          "Parent passport, birth certificate, police certificates, translations, and other civil records needed across NVC and interview stages.",
        icon: "identity",
      },
      {
        title: "Government Forms",
        description:
          "I-130, DS-260, I-864, fee records, and case notices that must stay accurate and easy to retrieve.",
        icon: "forms",
      },
      {
        title: "Interview Preparation",
        description:
          "Medical exam, original civil documents, appointment letter, and sponsor relationship proof prepared for the consulate.",
        icon: "interview",
      },
      // {
      //   title: "Arrival & Post-Approval Documents",
      //   description:
      //     "Visa packet, U.S. entry planning, immigrant fee, address readiness, and green-card delivery tracking.",
      //   icon: "arrival",
      // },
    ],
    supportingResources: [
      {
        title: "Parent civil file checklist",
        description:
          "Keep relationship records, translations, and identity documents ready by stage.",
      },
      {
        title: "Sponsor support tracker",
        description: "Organize tax and income proof before NVC review begins.",
      },
    ],
    evidence: [
      "Child's proof of U.S. citizenship",
      "Parent's birth certificate and certified translation if needed",
      "Petitioner's birth certificate showing the relationship",
      "U.S. domicile and tax support documents for the sponsor",
    ],
    checklist: [
      "Proof of citizenship for the petitioner",
      "Birth records or adoption/step-parent documents",
      "Tax transcripts, pay stubs, and I-864 support packet",
      "Police certificates and medical exam before interview",
      "Interview letter and passport-ready civil file",
    ],
    callout: {
      eyebrow: "Expert tip",
      title: "IR-5 is strongest when the parent-child paper trail is built early.",
      body: "Age, domicile, and relationship evidence should be organized before filing. That keeps the case from stalling later when the NVC or embassy asks for proof.",
    },
    ctaPrimary: {
      label: "Start IR-5 assessment",
      href: ir5journeyHref,
    },
    ctaSecondary: {
      label: "Talk to an expert",
      href: "/book-consultation",
    },
  },
  "ir-2": {
    slug: "ir-2",
    code: "IR-2 / CR-2",
    title: "IR-2 Child Visa Journey",
    subtitle: "Unmarried child under 21 of a U.S. citizen",
    summary:
      "An immediate-relative visa pathway for a qualifying unmarried child of a U.S. citizen, including biological children, stepchildren, and adopted children.",
    heroEyebrow: "Immediate relative category",
    heroImage: "/assets/images/ir2-doc-vault-image.jpg",
    heroOverlay: "linear-gradient(180deg, rgba(4, 67, 73, 0.10) 0%, rgba(4, 67, 73, 0.74) 100%)",
    quickFacts: [
      { label: "Petitioner", value: "U.S. citizen parent" },
      {
        label: "Child's eligibility",
        value: "Unmarried and under 21; CSPA may protect age in qualifying cases",
      },
      { label: "Qualifying relationship", value: "Biological, stepchild, or adopted child" },
      { label: "Visa availability", value: "Immediate relative; no annual numerical limit" },
    ],
    timeline: [
      {
        stage: "Stage 1",
        title: "Confirm eligibility and file Form I-130",
        summary:
          "The U.S. citizen parent files a separate Form I-130 for each qualifying child, proving citizenship and the parent-child relationship.",
        detail:
          "Evidence depends on the relationship: birth records for biological children, marriage records for stepchildren, or adoption and custody records for adopted children. Additional requirements may apply to children born out of wedlock.",
        metric: "Focus: qualifying parent-child relationship and I-130 petition",
        duration: "12 - 18 months",
        outcome:
          "USCIS adjudicates the petition. Approved cases proceed to the National Visa Center for consular processing.",
        rahvanaSupport:
          "Rahvana helps identify the relationship type, organize supporting records, and prepare the I-130 document checklist.",
      },
      {
        stage: "Stage 2",
        title: "National Visa Center (NVC) processing",
        summary:
          "NVC provides instructions for fees, the child's DS-260 application, financial sponsorship, and civil documents.",
        detail:
          "The petitioner generally submits Form I-864 and financial evidence unless an exemption applies. The child's documents and translations are uploaded through CEAC for NVC review.",
        metric: "Focus: DS-260, financial sponsorship, and civil documents",
        duration: "2 - 3 months after USCIS approval",
        outcome:
          "NVC declares the case documentarily complete when the required submissions are accepted for interview scheduling.",
        rahvanaSupport:
          "Rahvana helps organize the child's records, prepare application information, track CEAC submissions, and address NVC feedback.",
      },
      {
        stage: "Stage 3",
        title: "Medical examination and consular interview",
        summary:
          "The child completes a medical examination with an authorized panel physician and attends the immigrant visa interview.",
        detail:
          "All immigrant visa applicants, regardless of age, need the required medical examination and vaccinations. Bring the passport, DS-260 confirmation, appointment letter, and required original civil documents. Follow the embassy's instructions for minors.",
        metric: "Focus: medical examination, original documents, and interview",
        duration: "8 - 10 months after DQ",
        outcome:
          "The consular officer may issue the visa, request additional evidence, or place the case in administrative processing.",
        rahvanaSupport:
          "Rahvana helps track medical preparation, interview requirements, original documents, and age-appropriate interview preparation.",
      },
      // {
      //   stage: "Stage 4",
      //   title: "Visa issuance, U.S. entry, and post-arrival status",
      //   summary:
      //     "After visa issuance, the child travels to the United States and is generally admitted as a lawful permanent resident.",
      //   detail:
      //     "Review visa validity, travel instructions, and any required USCIS immigrant fee. A child under 18 may automatically acquire U.S. citizenship after admission if all Child Citizenship Act requirements are met, including U.S. citizen parentage and residence in that parent's legal and physical custody. This does not apply automatically to every IR-2 child.",
      //   metric: "Outcome depends on the child's age and citizenship eligibility",
      //   duration: "After visa issuance; post-arrival timing varies",
      //   outcome:
      //     "The child becomes a lawful permanent resident or may automatically acquire U.S. citizenship if all legal requirements are met.",
      //   rahvanaSupport:
      //     "Rahvana helps organize travel reminders, immigrant-fee guidance, and post-entry tasks, including a review of possible automatic citizenship eligibility.",
      // },
    ],
    preparationHeading: "What Families Need Along the IR-2 Child Visa Journey",
    preparationDescription:
      "IR-2 cases require proof of the petitioner's U.S. citizenship, a qualifying parent-child relationship, and the child's eligibility. Requirements vary for biological, stepchild, and adopted-child cases. Rahvana helps organize the required documents, applications, and interview preparation.",
    preparationCategories: [
      {
        title: "Parent-Child Relationship Evidence",
        description:
          "Birth certificates and supporting records establishing the relationship, including additional evidence for biological, stepchild, or adopted-child cases.",
        icon: "relationship",
      },
      {
        title: "Adoption or Stepparent Records",
        description:
          "Marriage certificates or adoption decrees, along with required legal custody and joint-residence evidence where applicable.",
        icon: "identity",
      },
      {
        title: "Financial Sponsorship",
        description:
          "The petitioner's Form I-864, income details, and supporting financial documents, unless a specific exemption applies.",
        icon: "financial",
      },
      {
        title: "Civil & Identity Documents",
        description:
          "The child's valid passport, birth certificate, police certificates where required, and country-specific civil documents with translations.",
        icon: "identity",
      },
      {
        title: "Government Forms & NVC Submissions",
        description:
          "Accurate Form I-130 and DS-260 information, required financial forms, fee payments, and supporting documents submitted through CEAC.",
        icon: "forms",
      },
      {
        title: "Medical & Interview Preparation",
        description:
          "The authorized panel-physician medical examination, required vaccinations, embassy instructions, and original documents for the interview.",
        icon: "interview",
      },
      {
        title: "Age and Citizenship Review",
        description:
          "Review the child's age and marital status under applicable CSPA rules, and check possible automatic U.S. citizenship eligibility after entry.",
        icon: "arrival",
      },
    ],
    supportingResources: [
      {
        title: "Parent-Child Relationship Organizer",
        description:
          "Organize birth, marriage, or adoption records based on the child's qualifying relationship.",
      },
      {
        title: "Child's NVC Document Checklist",
        description:
          "Track the child's application, civil documents, financial sponsorship, and interview requirements.",
      },
    ],
    evidence: [
      "Petitioner's proof of U.S. citizenship",
      "Child's birth certificate and relationship evidence",
      "Marriage or adoption records, where applicable",
      "Required custody and joint-residence evidence for adopted-child cases",
      "Form I-864 and financial evidence, unless exempt",
      "Child's passport, civil documents, translations, and interview records",
    ],
    checklist: [
      "Confirm the petitioner's U.S. citizenship and the child's qualifying relationship",
      "Check the child's age and unmarried status, including CSPA where relevant",
      "File a separate Form I-130 for each child",
      "Collect relationship-specific and civil documents",
      "Complete the child's DS-260 and required CEAC submissions",
      "Prepare financial sponsorship documents or confirm an applicable exemption",
      "Complete the medical examination and required vaccinations",
      "Attend the consular interview with the required documents",
      "Review visa validity, travel instructions, and possible citizenship eligibility",
    ],
    callout: {
      eyebrow: "Important eligibility note",
      title: "Not every parent-child relationship automatically qualifies for IR-2.",
      body: "Stepchild and adopted-child cases have additional requirements. The child must also remain unmarried, and applicable age-protection rules should be reviewed. Some children may automatically acquire U.S. citizenship after admission if they meet all Child Citizenship Act requirements.",
    },
    ctaPrimary: {
      label: "Start IR-2 assessment",
      href: ir2journeyHref,
    },
    ctaSecondary: {
      label: "Talk to an expert",
      href: "/book-consultation",
    },
  },
  "f-4": {
    slug: "f-4",
    code: "F-4",
    title: "F-4 Sibling Visa Journey",
    subtitle: "Brother or sister of a U.S. citizen age 21+",
    summary:
      "A family preference visa pathway for brothers and sisters of U.S. citizens. The sibling's spouse and unmarried children under 21 can immigrate on the same case as derivatives.",
    heroEyebrow: "Family preference category",
    heroImage: "/assets/images/f4-sbilings.png",
    heroOverlay: "linear-gradient(180deg, rgba(4, 67, 73, 0.10) 0%, rgba(4, 67, 73, 0.74) 100%)",
    quickFacts: [
      { label: "Petitioner", value: "U.S. citizen brother or sister, age 21 or older" },
      {
        label: "Qualifying relationship",
        value: "At least one common parent, by birth, step-relationship or adoption",
      },
      { label: "Family members", value: "Spouse and unmarried children under 21 as derivatives" },
      {
        label: "Visa availability",
        value: "Annual limit; wait for the priority date to become current",
      },
    ],
    timeline: [
      {
        stage: "Stage 1",
        title: "Confirm eligibility and file Form I-130",
        summary:
          "This step is done by the sponsoring sibling, the brother or sister who is the U.S. citizen. They file Form I-130 and prove two things: they are a U.S. citizen, and they share at least one parent with the sibling they are sponsoring.",
        detail:
          "Both siblings' birth certificates must show the common parent. Half, step and adopted siblings need extra records, such as the parents' marriage and divorce papers or the adoption decree. The filing date becomes the priority date.",
        metric: "Focus: common-parent evidence and I-130 petition",
        duration: "Varies by USCIS processing times",
        outcome:
          "USCIS approves the petition and sends it to the National Visa Center, where the case waits for the priority date.",
        rahvanaSupport:
          "Rahvana helps identify the sibling relationship type, organize both siblings' civil records, and prepare the I-130 document checklist.",
      },
      {
        stage: "Stage 2",
        title: "Priority date wait and National Visa Center (NVC) processing",
        summary:
          "The case waits until the priority date is current in the Visa Bulletin, then NVC collects fees, DS-260 forms, financial sponsorship and civil documents.",
        detail:
          "The wait is often many years. During it, keep family details current: marriages, new children and children turning 21 can change who qualifies. Each derivative family member needs a DS-260, and the petitioner files Form I-864.",
        metric: "Focus: priority date, family updates, DS-260 and I-864",
        duration: "Depends on the Visa Bulletin",
        outcome:
          "NVC declares the case documentarily complete and schedules the interview once a visa number is available.",
        rahvanaSupport:
          "Rahvana tracks the priority date, flags children at risk of aging out, and organizes documents for every applicant on the case.",
      },
      {
        stage: "Stage 3",
        title: "Medical examination and consular interview",
        summary:
          "Every applicant completes a medical examination with an authorized panel physician and attends the immigrant visa interview.",
        detail:
          "Bring passports, DS-260 confirmations, the appointment letter, original civil documents and police certificates for applicants aged 16 and older. The officer may ask detailed questions about the sibling relationship and the family.",
        metric: "Focus: medical examinations, original documents and interview",
        duration: "After the interview is scheduled",
        outcome:
          "The consular officer may issue the visas, request more evidence, or place the case in administrative processing.",
        rahvanaSupport:
          "Rahvana helps track medical preparation, original documents and F-4 interview practice for the whole family.",
      },
    ],
    preparationHeading: "What Families Need Along the F-4 Sibling Visa Journey",
    preparationDescription:
      "F-4 cases require proof of the petitioner's U.S. citizenship, a common parent shared by both siblings, and the eligibility of every derivative family member. Rahvana helps organize the documents, applications and interview preparation for the whole family.",
    preparationCategories: [
      {
        title: "Sibling Relationship Evidence",
        description:
          "Both siblings' birth certificates showing the common parent, plus parents' marriage, divorce, step or adoption records where needed.",
        icon: "relationship",
      },
      {
        title: "Derivative Family Records",
        description:
          "The beneficiary's marriage certificate and the birth certificates and passports of a spouse and children immigrating on the case.",
        icon: "identity",
      },
      {
        title: "Financial Sponsorship",
        description:
          "The petitioner's Form I-864, income evidence and, when needed, a joint sponsor's documents.",
        icon: "financial",
      },
      {
        title: "Government Forms & NVC Submissions",
        description:
          "Accurate Form I-130 and a DS-260 for each applicant, fee payments and supporting documents submitted through CEAC.",
        icon: "forms",
      },
      {
        title: "Medical & Interview Preparation",
        description:
          "Panel-physician medical examinations, police certificates for applicants aged 16 and older, and the original documents for the interview.",
        icon: "interview",
      },
      {
        title: "Priority Date and Age Watch",
        description:
          "Follow the Visa Bulletin and review CSPA age protection for children who may turn 21 during the wait.",
        icon: "arrival",
      },
    ],
    supportingResources: [
      {
        title: "Sibling Relationship Organizer",
        description:
          "Organize the birth, marriage and adoption records that prove the common parent.",
      },
      {
        title: "Family NVC Document Checklist",
        description:
          "Track forms, civil documents and interview requirements for the beneficiary, spouse and children.",
      },
    ],
    evidence: [
      "Petitioner's proof of U.S. citizenship",
      "Both siblings' birth certificates showing the common parent",
      "Parents' marriage, divorce, step or adoption records, where applicable",
      "Beneficiary's marriage certificate and children's birth certificates",
      "Form I-864 and financial evidence",
      "Passports, police certificates, translations and interview records for each applicant",
    ],
    checklist: [
      "Confirm the petitioner is a U.S. citizen age 21 or older",
      "Confirm both siblings share at least one parent",
      "File Form I-130 and keep the receipt notice and priority date",
      "Watch the Visa Bulletin until the priority date is current",
      "Keep family details current and review CSPA for children near 21",
      "Complete a DS-260 for each applicant and submit civil documents",
      "Prepare the Affidavit of Support and any joint sponsor documents",
      "Complete medical examinations and attend the consular interview",
    ],
    callout: {
      eyebrow: "Important eligibility note",
      title: "F-4 visas have a long wait and an annual limit.",
      body: "A visa number is available only when the priority date is current. Children who turn 21 or marry during the wait may stop qualifying as derivatives unless CSPA protects them.",
    },
    ctaPrimary: {
      label: "Start F-4 assessment",
      href: f4journeyHref,
    },
    ctaSecondary: {
      label: "Talk to an expert",
      href: "/book-consultation",
    },
  },
  "f-1": {
    slug: "f-1",
    code: "F-1",
    title: "F-1 Student Visa Journey",
    subtitle: "For international students planning to study full-time in the United States",
    summary:
      "A nonimmigrant visa pathway for students accepted into an eligible U.S. academic program. Navigate school admission, Form I-20, SEVIS, DS-160, the visa interview and departure.",
    heroEyebrow: "Student visa category",
    heroImage: "/assets/images/f1-student-visa.png",
    heroOverlay: "linear-gradient(180deg, rgba(4, 67, 73, 0.10) 0%, rgba(4, 67, 73, 0.74) 100%)",
    quickFacts: [
      {
        label: "Applicant",
        value: "International student accepted into an eligible U.S. academic program",
      },
      {
        label: "School requirement",
        value: "Admission from an SEVP-certified school authorized to issue Form I-20",
      },
      {
        label: "Student record",
        value: "Form I-20 and SEVIS record",
      },
      {
        label: "Visa type",
        value: "Nonimmigrant visa for full-time academic study",
      },
    ],
    timeline: [
      {
        stage: "Stage 1",
        title: "Admissions and study",
        summary:
          "Explore U.S. schools and programs that match your goals. Compare admission requirements and apply to eligible institutions.",
        detail:
          "After acceptance, follow your school's instructions for international student documentation. The school issues Form I-20 once it has reviewed the required information and financial documentation.",
        metric: "Focus: school selection, applications and admission",
        duration: "Varies by school, program and admission cycle",
        outcome: "You receive an admission offer from a school authorized to issue Form I-20.",
        rahvanaSupport:
          "Rahvana's planned admissions guidance will help students with school selection, applications and the transition to visa preparation.",
      },
      {
        stage: "Stage 2",
        title: "Get visa-ready",
        summary:
          "Confirm your eligibility, receive and review Form I-20, pay the SEVIS fee, complete Form DS-160 and pay the visa application fee.",
        detail:
          "Verify your name, school, SEVIS ID and program dates on Form I-20. Prepare your academic and financial information before completing DS-160, and keep your submission and payment confirmations.",
        metric: "Focus: eligibility, I-20, SEVIS, DS-160 and visa fee",
        duration: "Depends on school processing and applicant preparation",
        outcome: "Your DS-160 is submitted and the applicable visa application fee is paid.",
        rahvanaSupport:
          "Rahvana guides students through eligibility checks, I-20 review, SEVIS preparation, DS-160 and visa fee guidance.",
      },
      {
        stage: "Stage 3",
        title: "Interview and departure",
        summary:
          "Book your interview, organize supporting documents and prepare to explain your academic plans and funding. Attend the interview and follow the instructions for your application decision and passport return.",
        detail:
          "Be ready to discuss your school, program, study plans and financial support. The consular officer may issue the visa, refuse the application under Section 221(g) for additional information or administrative processing, or refuse it under another applicable provision. If approved, follow passport return instructions and prepare for travel.",
        metric: "Focus: appointment, documents, interview and travel",
        duration: "Depends on appointment availability and visa processing",
        outcome:
          "If approved, you receive your passport and visa and can prepare for travel to the United States.",
        rahvanaSupport:
          "Rahvana helps students prepare interview documents and answers, understand application outcomes, manage 221(g) follow-ups and organize departure preparations.",
      },
    ],
    preparationHeading: "What Students Need Along the F-1 Visa Journey",
    preparationDescription:
      "An F-1 application involves school admission, student documentation, academic preparation and evidence that you can support your studies. Rahvana helps organize the information and documents needed throughout the application and interview process.",
    preparationCategories: [
      {
        title: "School Admission & Program Details",
        description:
          "Admission offer, school information, academic program details and communication from the institution.",
        icon: "relationship",
      },
      {
        title: "Form I-20 & SEVIS Record",
        description:
          "Form I-20 issued by the eligible school, SEVIS ID, program dates, study level and other student record details.",
        icon: "identity",
      },
      {
        title: "Academic Background",
        description:
          "Previous educational records, transcripts, certificates, test scores where applicable and information supporting your intended course of study.",
        icon: "education",
      },
      {
        title: "Financial Preparation",
        description:
          "Evidence of available funds and financial support for tuition, living expenses and other estimated study costs, consistent with your school and application circumstances.",
        icon: "financial",
      },
      {
        title: "Government Forms & Visa Application",
        description:
          "Accurate Form DS-160, SEVIS I-901 fee payment, visa application fee payment, appointment confirmation and supporting application records.",
        icon: "forms",
      },
      {
        title: "Interview & Travel Preparation",
        description:
          "Interview documents, preparation for questions about your studies and funding, passport return instructions and departure planning.",
        icon: "interview",
      },
    ],
    supportingResources: [
      {
        title: "F-1 School & Admission Organizer",
        description:
          "Keep track of school applications, admission offers, program details and important communication from your institution.",
      },
      {
        title: "I-20 & DS-160 Preparation Checklist",
        description:
          "Review your student information, SEVIS details, Form I-20, DS-160 and required fee payments before booking your interview.",
      },
      {
        title: "F-1 Interview Preparation Guide",
        description:
          "Organize your academic background, study plans, financial information and supporting documents before your consular interview.",
      },
    ],
    evidence: [
      "Valid passport",
      "School admission offer and Form I-20",
      "SEVIS ID and I-901 fee payment confirmation",
      "DS-160 confirmation page",
      "Visa application fee payment confirmation",
      "Interview appointment confirmation",
      "Academic transcripts, certificates and relevant test scores",
      "Evidence of financial support for tuition and living expenses",
      "Additional documents requested by the consular officer, where applicable",
    ],
    checklist: [
      "Research eligible U.S. schools and academic programs",
      "Submit applications and receive an admission offer",
      "Obtain Form I-20 from the school",
      "Check the information on Form I-20 for accuracy",
      "Pay the required SEVIS I-901 fee",
      "Complete and submit Form DS-160",
      "Pay the applicable visa application fee",
      "Book the visa interview appointment",
      "Prepare academic, financial and supporting documents",
      "Practice explaining your academic plans and reasons for studying in the United States",
      "Attend the consular interview",
      "Review the visa decision and follow any additional instructions",
      "Complete passport return arrangements if the visa is issued",
      "Prepare for departure and review the permitted entry period",
    ],
    callout: {
      eyebrow: "Important student visa note",
      title: "An admission offer does not guarantee an F-1 visa.",
      body: "Receiving Form I-20 and paying the required fees are important parts of the application process, but the consular officer independently assesses your eligibility. You must qualify for F-1 classification and follow the instructions provided for your individual application.",
    },
    ctaPrimary: {
      label: "Start F-1 assessment",
      href: f1journeyHref,
    },
    ctaSecondary: {
      label: "Talk to an expert",
      href: "/book-consultation",
    },
  },
};

export const EXPLORER_FILTERS: JourneyCategory[] = ["Family", "Work", "Nonimmigrant"];

export function getJourneyDetail(slug: JourneySlug) {
  return JOURNEY_DETAILS[slug];
}
