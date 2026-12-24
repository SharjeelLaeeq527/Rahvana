import type { Metadata } from "next";
import { IR5_ENABLED, IR2_ENABLED, F4_ENABLED, F1_ENABLED } from "@/lib/feature-flags";
import { JourneyLayoutClient } from "./JourneyLayoutClient";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://rahvana.com";

/** Unlaunched journeys stay hidden on production (see lib/feature-flags): true when this slug
 * belongs to a gated category whose flag is off. Both slug forms are covered. */
const isGatedJourneySlug = (slug: string) =>
  (!IR5_ENABLED && (slug === "ir-5" || slug === "ir5-journey")) ||
  (!IR2_ENABLED && (slug === "ir-2" || slug === "ir2-journey")) ||
  (!F4_ENABLED && (slug === "f-4" || slug === "f4-journey")) ||
  (!F1_ENABLED && (slug === "f-1" || slug === "f1-journey"));

/**
 * Per-journey metadata for /visa-category/[visa-journey].
 *
 * The page.tsx is "use client" so it can't export metadata directly.
 * This layout.tsx sits above it and generates the correct title,
 * description, keywords, and structured data for each journey type.
 */

interface VisaJourneyMeta {
  title: string;
  description: string;
  keywords: string[];
}

const JOURNEY_META: Record<string, VisaJourneyMeta> = {
  "ir-1": {
    title: "IR-1 Spouse Visa Journey",
    description:
      "Complete step-by-step guide to the IR-1 / CR-1 immediate relative spouse visa process — from filing I-130 with USCIS to the consular interview in Pakistan. Guided by Rahvana.",
    keywords: [
      "IR-1 visa",
      "CR-1 visa",
      "spouse visa USA",
      "IR-1 roadmap",
      "IR-1 steps",
      "I-130 petition",
      "NVC processing",
      "consular interview Pakistan",
      "spouse visa Pakistan to USA",
    ],
  },
  "ir-5": {
    title: "IR-5 Parent Visa Journey",
    description:
      "Complete step-by-step guide to the IR-5 immediate relative parent visa — sponsoring a parent for a U.S. green card. Walk through I-130, NVC, and consulate steps with Rahvana.",
    keywords: [
      "IR-5 visa",
      "parent visa USA",
      "IR-5 roadmap",
      "sponsor parent green card",
      "IR-5 steps",
      "I-130 for parents",
      "parent immigrant visa",
      "immediate relative visa",
      "parent visa Pakistan to USA",
    ],
  },
  "ir-2": {
    title: "IR-2 Child Visa Journey",
    description:
      "Step-by-step guide to the IR-2 immediate relative child visa — petitioning for an unmarried child under 21 to immigrate to the United States.",
    keywords: [
      "IR-2 visa",
      "child visa USA",
      "IR-2 roadmap",
      "child immigrant visa",
      "immediate relative child",
      "I-130 for child",
    ],
  },
  "f-4": {
    title: "F-4 Sibling Visa Journey",
    description:
      "Step-by-step guide to the F-4 U.S. sibling immigrant visa process — from filing Form I-130 and completing NVC processing to medical examinations and the consular interview. Includes guidance for eligible derivative family members.",
    keywords: [
      "F-4 visa",
      "F-4 sibling visa",
      "sibling visa USA",
      "F-4 visa process",
      "F-4 visa Pakistan",
      "sibling immigrant visa",
      "I-130 sibling petition",
      "F-4 visa NVC processing",
      "F-4 visa interview",
      "derivative beneficiaries",
    ],
  },
  "f-1": {
    title: "F-1 Student Visa Journey",
    description:
      "Complete guide to the F-1 U.S. student visa — from university acceptance to SEVIS, DS-160, visa interview, and arrival. Guided by Rahvana.",
    keywords: [
      "F-1 student visa",
      "F-1 visa guide",
      "US student visa Pakistan",
      "SEVIS",
      "DS-160",
      "F-1 visa steps",
      "student visa roadmap",
    ],
  },
};

const DEFAULT_META: VisaJourneyMeta = {
  title: "Visa Journey",
  description:
    "Step-by-step visa journey guide — Rahvana guides you through every stage of the U.S. immigration process.",
  keywords: ["U.S. visa", "immigration guide", "visa roadmap"],
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ "visa-journey": string }>;
}): Promise<Metadata> {
  const { "visa-journey": slug } = await params;

  // Gated journeys on production: emit generic, non-indexed metadata so the title,
  // keywords, and social preview never expose them.
  if (isGatedJourneySlug(slug)) {
    return {
      title: DEFAULT_META.title,
      description: DEFAULT_META.description,
      robots: { index: false, follow: false },
    };
  }

  const meta = JOURNEY_META[slug] ?? DEFAULT_META;
  const canonicalUrl = `${SITE_URL}/visa-category/${slug}`;

  return {
    title: meta.title,
    description: meta.description,
    keywords: meta.keywords,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${meta.title} · Rahvana`,
      description: meta.description,
      url: canonicalUrl,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${meta.title} · Rahvana`,
      description: meta.description,
    },
  };
}

import { JsonLd } from "@/app/components/seo/JsonLd";

const JOURNEY_HOWTO_SCHEMAS: Record<string, Record<string, unknown>> = {
  "ir-1": {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: "How to Apply for an IR-1 / CR-1 U.S. Spouse Visa",
    description:
      "Step-by-step roadmap for U.S. citizens sponsoring a foreign spouse for permanent residence (Green Card) through the IR-1/CR-1 visa process.",
    totalTime: "P14M",
    step: [
      {
        "@type": "HowToStep",
        name: "Stage 1: Petition Filing with USCIS (Form I-130)",
        text: "Gather relationship proofs, marriage certificates, and submit Form I-130 and Form I-130A to USCIS.",
        url: `${SITE_URL}/visa-category/ir-1#stage-1`,
      },
      {
        "@type": "HowToStep",
        name: "Stage 2: National Visa Center (NVC) Processing",
        text: "Pay NVC fees, complete Form DS-260, and submit Form I-864 Affidavit of Support with civil documents.",
        url: `${SITE_URL}/visa-category/ir-1#stage-2`,
      },
      {
        "@type": "HowToStep",
        name: "Stage 3: Medical Examination & Biometrics",
        text: "Attend the authorized medical exam clinic and submit biometrics before the embassy interview.",
        url: `${SITE_URL}/visa-category/ir-1#stage-3`,
      },
      {
        "@type": "HowToStep",
        name: "Stage 4: Consular Interview & Visa Issuance",
        text: "Attend the U.S. Embassy/Consulate interview, present original civil documents, and receive the immigrant visa stamp.",
        url: `${SITE_URL}/visa-category/ir-1#stage-4`,
      },
    ],
  },
  "ir-5": {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: "How to Sponsor a Parent for an IR-5 U.S. Immigrant Visa",
    description:
      "Step-by-step roadmap for U.S. citizens (age 21+) sponsoring parents for permanent residency in the United States.",
    totalTime: "P12M",
    step: [
      {
        "@type": "HowToStep",
        name: "Stage 1: USCIS Petition (Form I-130)",
        text: "File separate Form I-130 petitions for each parent with proof of U.S. citizenship and birth certificates.",
        url: `${SITE_URL}/visa-category/ir-5#stage-1`,
      },
      {
        "@type": "HowToStep",
        name: "Stage 2: NVC Civil Documents & Financial Sponsorship",
        text: "Submit Form DS-260, police character certificates, and Form I-864 showing sufficient income to support parent(s).",
        url: `${SITE_URL}/visa-category/ir-5#stage-2`,
      },
      {
        "@type": "HowToStep",
        name: "Stage 3: Medical Exam & Consular Interview",
        text: "Complete panel physician medical examination and attend the immigrant visa interview at the U.S. Embassy.",
        url: `${SITE_URL}/visa-category/ir-5#stage-3`,
      },
    ],
  },

  "ir-2": {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: "How to Apply for an IR-2 U.S. Child Immigrant Visa",
    description:
      "Step-by-step roadmap for U.S. citizens sponsoring their unmarried child under 21 for permanent residency in the United States through the IR-2 immediate relative visa process.",
    totalTime: "P12M",
    step: [
      {
        "@type": "HowToStep",
        name: "Stage 1: USCIS Petition Filing (Form I-130)",
        text: "File Form I-130 with USCIS and provide evidence of the parent-child relationship, the child's birth certificate, and proof of U.S. citizenship.",
        url: `${SITE_URL}/visa-category/ir-2#stage-1`,
      },
      {
        "@type": "HowToStep",
        name: "Stage 2: National Visa Center (NVC) Processing",
        text: "Pay the required NVC fees, complete Form DS-260, submit civil documents, and provide Form I-864 Affidavit of Support when required.",
        url: `${SITE_URL}/visa-category/ir-2#stage-2`,
      },
      {
        "@type": "HowToStep",
        name: "Stage 3: Medical Examination, Biometrics & Consular Interview",
        text: "Complete the required medical examination and biometrics, attend the U.S. Embassy or Consulate interview, and receive the IR-2 immigrant visa if approved.",
        url: `${SITE_URL}/visa-category/ir-2#stage-3`,
      },
    ],
  },
  "f-4": {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: "How to Apply for an F-4 U.S. Sibling Immigrant Visa",
    description:
      "Step-by-step roadmap for U.S. citizens sponsoring eligible siblings for permanent residence in the United States through the F-4 family preference category, including petition filing, NVC processing, and medical examinations and interviews for the principal applicant and eligible derivative family members.",
    step: [
      {
        "@type": "HowToStep",
        name: "Stage 1: Sibling Petition Filing with USCIS",
        text: "Review the petitioner's eligibility and qualifying sibling relationship, gather the required relationship evidence, and file Form I-130 with USCIS.",
        url: `${SITE_URL}/visa-category/f-4#stage-1`,
      },
      {
        "@type": "HowToStep",
        name: "Stage 2: National Visa Center (NVC) Processing",
        text: "Follow the immigrant visa process as the priority date progresses, complete the required NVC fees and forms, and submit the applicable financial sponsorship and civil documents for the principal applicant and eligible derivatives.",
        url: `${SITE_URL}/visa-category/f-4#stage-2`,
      },
      {
        "@type": "HowToStep",
        name: "Stage 3: Medical Examination & Consular Interview",
        text: "Follow the interview instructions, arrange individual medical examinations for applicable family members, prepare the required documents, complete courier arrangements, and attend the immigrant visa interview. Follow any additional instructions if the case receives a 221(g) refusal.",
        url: `${SITE_URL}/visa-category/f-4#stage-3`,
      },
    ],
  },
  "f-1": {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: "How to Apply for an F-1 U.S. Student Visa",
    description:
      "Step-by-step guide for international students applying to study in the United States on an F-1 student visa, covering school admissions, Form I-20, SEVIS fee payment, DS-160 submission, visa interview preparation, and departure.",
    step: [
      {
        "@type": "HowToStep",
        name: "Chapter 1: Admissions & Study",
        text: "Choose suitable U.S. schools, complete the admission application process, and receive an admission offer from a school authorized to issue Form I-20. This offer allows you to move forward with the student visa preparation process.",
        url: `${SITE_URL}/visa-category/f-1#chapter-1`,
      },
      {
        "@type": "HowToStep",
        name: "Chapter 2: Get Visa-Ready",
        text: "Check your eligibility for an F-1 student visa, receive and carefully review your Form I-20, pay the required SEVIS I-901 fee, complete and submit Form DS-160, and pay the applicable visa application fee.",
        url: `${SITE_URL}/visa-category/f-1#chapter-2`,
      },
      {
        "@type": "HowToStep",
        name: "Chapter 3: Interview & Departure",
        text: "Book your visa interview appointment, prepare the required documents and interview answers, attend your consular interview, review the decision, follow the passport return instructions, and prepare for travel to the United States after receiving your visa.",
        url: `${SITE_URL}/visa-category/f-1#chapter-3`,
      },
    ],
  },
};

export default async function VisaJourneyLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ "visa-journey": string }>;
}) {
  const { "visa-journey": slug } = await params;
  // Gated journeys on production: do not inject their HowTo structured data.
  const howToSchema = isGatedJourneySlug(slug) ? undefined : JOURNEY_HOWTO_SCHEMAS[slug];

  return (
    <>
      {howToSchema && <JsonLd schema={howToSchema} />}
      <JourneyLayoutClient journeySlug={slug}>{children}</JourneyLayoutClient>
    </>
  );
}
