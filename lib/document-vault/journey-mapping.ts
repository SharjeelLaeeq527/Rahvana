import { ALL_DOCUMENTS } from "./document-definitions";
import { VisaCategory, ScenarioFlags } from "./types";
import {
  getBaseVisaCategory,
  UNKNOWN_VISA_CATEGORY,
  isMultiCandidateCategory,
} from "@/lib/candidate/candidateSyncService";
import { getCandidateSlot, getJourneyKeyForCandidate, parseJourneyKey } from "@/lib/candidate/candidateKeys";

export { getBaseVisaCategory, isMultiCandidateCategory };

/**
 * Check whether any vault document matches a journey doc item,
 * considering dynamic-category parents.
 *
 * When a parent doc (e.g. "Proof of U.S. Citizenship") has `isDynamicCategory: true`,
 * the MultipleDocumentUploadModal stores uploads under the sub-type's mapped ID
 * (e.g. "passport-petitioner" for "U.S. passport") or a dynamic slot ID.
 * A simple `documentDefId === vaultId` check would miss those.
 */
export function isDocUploadedInVault(
  docName: string,
  mappedId: string,
  uploadedDocs: { documentDefId: string }[]
): boolean {
  // 1. Direct exact match
  if (uploadedDocs.some((d) => d.documentDefId === mappedId)) return true;

  // 2. Check if the mapped ID is a dynamic-category parent
  const parentDef = ALL_DOCUMENTS.find((d) => d.id === mappedId);
  if (!parentDef?.isDynamicCategory) return false;

  const parentCategory = (parentDef as any).category as string | undefined;

  // 3. Check sub-type mapped IDs from suggestions
  if (parentDef.suggestions) {
    for (const opt of parentDef.suggestions) {
      const subId = mapDocumentNameToId(opt);
      if (subId !== mappedId && subId !== "misc-document") {
        if (uploadedDocs.some((d) => d.documentDefId === subId)) return true;
      }
    }
  }

  // 4. Check dynamic slot IDs (pattern: dynamic-{CATEGORY}-{slug})
  // If ANY doc exists under this parent's category, it counts as uploaded.
  // The parent name (e.g. "Relationship Evidence") won't match individual
  // slot slugs (e.g. "communication-history"), so we match by category alone.
  if (parentCategory) {
    if (uploadedDocs.some((d) => d.documentDefId.startsWith(`dynamic-${parentCategory}-`))) {
      return true;
    }
  }

  return false;
}

/** A row defined only for the F-4 (sibling) vault. */
function isF4OnlyDocument(doc: { applicableVisas?: string[] }): boolean {
  return doc.applicableVisas?.length === 1 && doc.applicableVisas[0] === "F-4";
}

/**
 * Maps common document names from journey JSONs to document tool definition IDs
 */
export function mapDocumentNameToId(name: string): string {
  const normalized = name.toLowerCase().trim();

  // F-4 derivative family (the sibling beneficiary's spouse and children). Routed first so
  // "Derivative spouse passport" / "... police certificate" do not fall into the beneficiary's
  // own passport / police rows below. No other journey names a document "derivative".
  if (normalized.includes("derivative")) {
    const isChild = /child|son|daughter/.test(normalized);
    if (normalized.includes("police") || normalized.includes("pcc")) {
      return isChild ? "f4-derivative-children-police-certs" : "f4-derivative-spouse-police-cert";
    }
    if (normalized.includes("passport") && !normalized.includes("photo")) {
      return isChild ? "children-passports" : "f4-derivative-spouse-passport";
    }
    if (normalized.includes("birth")) {
      return isChild ? "children-birth-certs" : "f4-derivative-spouse-birth-cert";
    }
    if (normalized.includes("marriage") || normalized.includes("nikah")) {
      return "f4-beneficiary-marriage-cert";
    }
  }

  // Passport matching (avoiding passport photos)
  if (normalized.includes("passport") && !normalized.includes("photo")) {
    if (normalized.includes("petitioner") || normalized.includes("sponsor")) {
      return "passport-petitioner";
    }
    if (normalized.includes("child")) {
      return "children-passports";
    }
    return "passport-beneficiary";
  }

  // Police Clearance matching
  if (normalized.includes("police") || normalized.includes("pcc")) {
    return "police-certificate-pakistan";
  }

  // Affidavit of Support matching
  if (normalized.includes("affidavit of support") || normalized.includes("i-864") || normalized.includes("i864")) {
    if (normalized.includes("joint")) {
      return "joint-i864";
    }
    if (normalized.includes("contract") || normalized.includes("i-864a") || normalized.includes("i864a")) {
      return "i-864a-contract";
    }
    if (normalized.includes("ez") || normalized.includes("i-864ez") || normalized.includes("i864ez")) {
      return "i-864ez-affidavit";
    }
    return "i-864-affidavit";
  }

  // DS-260 matching
  if (normalized.includes("ds-260") || normalized.includes("ds260")) {
    return "ds-260";
  }

  // Petitioner birth certificate check
  // "Petitioner's Original or Certified Birth Certificate" (F-4) is the petitioner's own record;
  // citizenship-proof titles that merely list a birth certificate keep their own row.
  if (
    normalized.includes("birth certificate of petitioner") ||
    normalized.includes("birth certificate (petitioner)") ||
    (normalized.startsWith("petitioner") && normalized.includes("birth certificate") && !normalized.includes("citizenship"))
  ) {
    return "birth-cert-petitioner";
  }

  // Route Joint Sponsor documents first to prevent them from mapping to petitioner's tax/income definitions
  if (normalized.includes("joint sponsor") || normalized.includes("sponsor 1") || normalized.includes("sponsor 2") || normalized.includes("-js")) {
    let suffix = "";
    if (normalized.includes("joint sponsor 1") || normalized.includes("sponsor 1")) suffix = "-joint-sponsor-1";
    else if (normalized.includes("joint sponsor 2") || normalized.includes("sponsor 2")) suffix = "-joint-sponsor-2";
    else suffix = "-joint-sponsor-1";

    if (normalized.includes("i-864") || normalized.includes("affidavit")) {
      return `joint-i864${suffix}`;
    }
    if (normalized.includes("w-2") || normalized.includes("w2")) {
      return `joint-w2${suffix}`;
    }
    if (normalized.includes("tax") || normalized.includes("transcript")) {
      return `joint-tax-returns${suffix}`;
    }
    if (normalized.includes("pay") || normalized.includes("stub") || normalized.includes("salary")) {
      return `joint-pay-stubs${suffix}`;
    }
    if (normalized.includes("employment") || normalized.includes("letter") || normalized.includes("employer")) {
      return `joint-employment-letter${suffix}`;
    }
    if (normalized.includes("asset")) {
      return `joint-assets${suffix}`;
    }
    if (normalized.includes("citizenship") || normalized.includes("lawful permanent resident") || normalized.includes("status")) {
      return `joint-citizenship-proof${suffix}`;
    }
    if (normalized.includes("organized income") || normalized.includes("organized packet")) {
      return `organized-income-packet${suffix}`;
    }
  }

  // Route Household Member documents
  if (normalized.includes("household member") || normalized.includes("hm-")) {
    let suffix = "";
    if (normalized.includes("household member 1") || normalized.includes("hm-1")) suffix = "-household-member-1";
    else if (normalized.includes("household member 2") || normalized.includes("hm-2")) suffix = "-household-member-2";
    else if (normalized.includes("household member 3") || normalized.includes("hm-3")) suffix = "-household-member-3";
    else suffix = "-household-member-1";

    if (normalized.includes("income") || normalized.includes("tax") || normalized.includes("w-2") || normalized.includes("pay")) {
      return `household-member-income${suffix}`;
    }
    if (normalized.includes("residence") || normalized.includes("shared") || normalized.includes("address")) {
      return `household-member-residence${suffix}`;
    }
    if (normalized.includes("i-864a") || normalized.includes("contract")) {
      return `i-864a-contract${suffix}`;
    }
    if (normalized.includes("marriage")) {
      return `hh-marriage${suffix}`;
    }
    if (normalized.includes("id") || normalized.includes("identity")) {
      return `hh-id${suffix}`;
    }
    if (normalized.includes("birth")) {
      return `hh-birth${suffix}`;
    }
    if (normalized.includes("family") || normalized.includes("link") || normalized.includes("connection")) {
      return `hh-family-link${suffix}`;
    }
  }

  // Route general/petitioner documents
  if (normalized.includes("petitioner")) {
    if (normalized.includes("w-2") || normalized.includes("w2")) {
      return "w2-forms";
    }
    if (normalized.includes("tax") || normalized.includes("transcript")) {
      return "tax-returns-petitioner";
    }
    if (normalized.includes("pay") || normalized.includes("stub") || normalized.includes("salary")) {
      return "pay-stubs";
    }
    if (normalized.includes("employment") || normalized.includes("letter") || normalized.includes("employer")) {
      return "employment-letter";
    }
    if (normalized.includes("asset")) {
      return "asset-evidence";
    }
    if (normalized.includes("organized income") || normalized.includes("organized packet")) {
      return "organized-income-packet";
    }
  }

  // Route packets and backup evidence. A relationship backup set (e.g. the F-4 "Sibling and
  // Family Relationship Backup Set") is relationship evidence, not prior-year tax backup.
  if (normalized.includes("relationship") && normalized.includes("backup")) {
    return "relationship-evidence-backup";
  }
  if (normalized.includes("prior-year") || normalized.includes("prior year") || normalized.includes("backup")) {
    return "prior-year-backup";
  }
  if (normalized.includes("upload-ready") || normalized.includes("upload ready")) {
    return "upload-packet";
  }
  if (normalized.includes("organized income") || normalized.includes("organized packet")) {
    return "organized-income-packet";
  }

  // Simple hardcoded mapping for common ones
  const mapping: Record<string, string> = {
    // Stage II (NVC) Specific Mappings
    "beneficiary passport biographic page": "passport-beneficiary",
    "marriage certificate / marriage registration record": "nadra-mrc",
    "pakistan police character certificate (pcc)": "police-certificate-pakistan",
    "death certificate of former spouse": "death-cert-prior-spouse",
    "death certificate of petitioner's former spouse": "death-cert-prior-spouse",
    "death certificate of beneficiary's former spouse": "death-cert-prior-spouse",
    "doc_petitioner_spouse_death": "death-cert-prior-spouse",
    "doc_beneficiary_spouse_death": "death-cert-prior-spouse",
    "petitioner's divorce decree": "divorce-decree-beneficiary",
    "beneficiary's divorce decree": "divorce-decree-beneficiary",
    "doc_petitioner_divorce": "divorce-decree-beneficiary",
    "doc_beneficiary_divorce": "divorce-decree-beneficiary",
    "children's birth certificates": "children-birth-certs",
    "children's passport copies": "children-passports",
    "doc_children_birth_certs": "children-birth-certs",
    "doc_children_passports": "children-passports",
    "joint sponsor's form i-864": "joint-i864",
    "joint sponsor's tax returns (3 years)": "joint-tax-returns",
    "joint sponsor's employment letter": "joint-employment-letter",
    "joint sponsor's pay stubs": "joint-pay-stubs",
    "doc_joint_i864": "joint-i864",
    "doc_joint_tax_returns": "joint-tax-returns",
    "doc_joint_employment": "joint-employment-letter",
    "doc_joint_pay_stubs": "joint-pay-stubs",
    "military service records": "military-records",
    "doc_military_records": "military-records",
    "court / disposition records": "court-records",
    "police disposition letters": "police-disposition",
    "doc_court_records": "court-records",
    "doc_police_disposition": "police-disposition",
    "name change documents": "name-change-proof",
    "name change documentation": "name-change-proof",
    "name change or identity discrepancy evidence": "name-change-proof",
    "doc_name_change": "name-change-proof",
    "missing document / record unavailability evidence": "missing-document-evidence",
    "organized translation set": "organized-translation-set",
    "upload-ready file copies": "upload-ready-copies",
    "relationship evidence backup set": "relationship-evidence-backup",
    "prior marriage termination documents": "divorce-decree-beneficiary",
    "interview letter": "interview-letter",
    "sealed medical envelope": "medical-results-envelope",

    // Parent / IR-5 Specific Mappings
    "petitioner's birth certificate": "birth-cert-petitioner",
    "petitioner's birth certificate showing the parent beneficiary": "birth-cert-petitioner",
    "petitioner's original or certified birth certificate showing the parent beneficiary": "birth-cert-petitioner",
    "parent beneficiary passport biographic page": "passport-beneficiary",
    "pakistani passport (parent beneficiary)": "passport-beneficiary",
    "parent beneficiary birth certificate": "birth-cert-beneficiary",
    "parent beneficiary's official birth certificate": "birth-cert-beneficiary",
    "parent beneficiary's birth certificate": "birth-cert-beneficiary",
    "parent's official civil birth record": "birth-cert-beneficiary",
    "parent's birth certificate": "birth-cert-beneficiary",
    "parent beneficiary marriage certificate": "parent-mrc",
    "marriage certificate / nikah nama of parent beneficiary (if applicable)": "parent-mrc",
    "marriage registration certificate and certified english translation (if applicable)": "parent-mrc",
    "divorce decrees or annulment records for prior marriages (if applicable)": "divorce-decree-beneficiary",
    // "prior marriage termination documents": "divorce-decree-beneficiary",
    "death certificate of former spouse (if applicable)": "death-cert-prior-spouse",
    "father-child relationship evidence (if applicable)": "father-child-bona-fide",
    "father-child relationship evidence": "father-child-bona-fide",
    "stepparent marriage and prior-marriage termination records (if applicable)": "stepparent-marriage-cert",
    "stepparent relationship records": "stepparent-marriage-cert",
    "adoption, legal custody, and joint residence records (if applicable)": "adoption-decree",
    "adoption, legal custody, and joint residence records": "adoption-decree",
    "name change or identity discrepancy documents": "name-change-proof",
    "name change or identity-linking documents (if applicable)": "name-change-proof",
    "court and prison records (if applicable)": "court-records",
    "court and prison records": "court-records",
    "military or service records (if applicable)": "military-records",
    "military or service records": "military-records",
    "certified english translations of non-english documents (if required)": "certified-translations",
    "certified english translations": "certified-translations",
    "ir-5 relationship evidence backup set": "relationship-evidence-backup",
    "interview originals and certified copies set": "interview-originals",
    "police certificate - pakistan (original and valid)": "police-certificate-pakistan",
    "police certificates from other countries (if applicable)": "police-certificate-pakistan",
    "parent identity and name-match evidence": "parent-identity-match",
    "parents' marriage certificate": "parents-marriage-cert",
    "evidence of a bona fide father-child relationship": "father-child-bona-fide",
    "marriage certificate creating the step-relationship": "stepparent-marriage-cert",
    "termination of prior marriages for step-relationship": "stepparent-prior-marriages",
    "final adoption decree": "adoption-decree",
    "legal custody and joint residence evidence": "adoption-custody-residence",
    "secondary parent-child relationship evidence": "secondary-relationship-evidence",
    "record unavailability evidence": "record-unavailability-evidence",
    "parent's marriage and prior-marriage records": "parent-marriage-history",
    "u.s. passport, birth certificate, naturalization certificate, or citizenship certificate (petitioner)": "citizenship-proof-petitioner",
    "birth certificates for all children of the parent beneficiary": "children-birth-certs",
    "w-2, 1099, and relevant tax schedules (if applicable)": "w2-forms",
    "current pay stubs and employment verification letter (if current income must be documented)": "pay-stubs",
    "most recent irs tax transcript or complete federal tax return - petitioner": "tax-returns-petitioner",
    "form i-864 affidavit of support - petitioner": "i-864-affidavit",
    "form i-864ez affidavit of support - petitioner": "i-864ez-affidavit",
    "form i-864ez: affidavit of support for certain sponsors": "i-864ez-affidavit",
    "form i-864ez, petitioner": "i-864ez-affidavit",
    "form i-864ez (affidavit of support)": "i-864ez-affidavit",
    "form i-864ez": "i-864ez-affidavit",
    "i-864ez form": "i-864ez-affidavit",
    "i-864ez": "i-864ez-affidavit",
    "proof of u.s. domicile - petitioner": "domicile-proof-petitioner",

    // Child / IR-2 Specific Mappings
    "child's birth certificate": "birth-cert-beneficiary",
    "child birth certificate": "birth-cert-beneficiary",
    "child beneficiary birth certificate": "birth-cert-beneficiary",
    "child's official civil birth record": "birth-cert-beneficiary",
    "child-birth": "birth-cert-beneficiary",
    "doc_child_birth_cert": "birth-cert-beneficiary",

    "nadra children registration certificate (b-form)": "nadra-crc",
    "nadra child registration certificate (crc / b-form) or frc": "nadra-crc",
    "child registration certificate (crc / b-form)": "nadra-crc",
    "child registration certificate": "nadra-crc",
    "nadra child registration certificate": "nadra-crc",
    "nadra crc": "nadra-crc",
    "crc / b-form": "nadra-crc",
    "b-form": "nadra-crc",
    "doc_child_crc": "nadra-crc",
    "nadra-crc": "nadra-crc",

    "family registration certificate (frc)": "family-registration-cert",
    "family registration certificate": "family-registration-cert",
    "frc": "family-registration-cert",
    "doc_frc": "family-registration-cert",

    "parents' marriage certificate (nikah nama and nadra mrc)": "child-parents-marriage-cert",
    "parents' marriage certificate (nikah nama & nadra mrc)": "child-parents-marriage-cert",
    "parents' marriage certificate (nikah nama / nadra mrc)": "child-parents-marriage-cert",
    "doc_parents_marriage": "child-parents-marriage-cert",
    "parents-marriage": "child-parents-marriage-cert",
    "child-parents-marriage-cert": "child-parents-marriage-cert",

    "legitimation or father-child relationship evidence": "child-father-relationship-evidence",
    "legitimation or bona fide father-child relationship evidence": "child-father-relationship-evidence",
    "evidence of a bona fide father-child relationship (child)": "child-father-relationship-evidence",
    "doc_legitimation": "child-father-relationship-evidence",
    "father-relationship": "child-father-relationship-evidence",
    "child-father-relationship-evidence": "child-father-relationship-evidence",

    "stepparent marriage and relationship records": "child-stepparent-marriage-cert",
    "doc_stepparent_marriage": "child-stepparent-marriage-cert",
    "stepparent-records": "child-stepparent-marriage-cert",
    "child-stepparent-marriage-cert": "child-stepparent-marriage-cert",

    "adoption decree, legal custody, and 2-year joint residence": "child-adoption-decree",
    "doc_adoption_decree": "child-adoption-decree",
    "adoption-records": "child-adoption-decree",
    "child-adoption-decree": "child-adoption-decree",

    "doc_adoption_custody_residence": "child-custody-residence-evidence",
    "child-custody-residence-evidence": "child-custody-residence-evidence",

    "custody order or other parent's consent": "child-custody-order-consent",
    "custody order and non-accompanying parent consent": "child-custody-order-consent",
    "legal custody decree or non-accompanying parent consent letter (noc)": "child-custody-order-consent",
    "custody order and the other parent's written consent": "child-custody-order-consent",
    "doc_custody_consent": "child-custody-order-consent",
    "custody-consent": "child-custody-order-consent",
    "child-custody-order-consent": "child-custody-order-consent",

    "proof of the child's unmarried status": "child-marital-status-attestation",
    "child-marital-status-attestation": "child-marital-status-attestation",

    "termination of the child's prior marriages": "child-prior-marriage-terminations",
    "child-prior-marriage-terminations": "child-prior-marriage-terminations",

    "termination of the parents' prior marriages": "parent-prior-marriage-terminations",
    "doc_stepparent_prior_marriages": "parent-prior-marriage-terminations",
    "parent-prior-marriage-terminations": "parent-prior-marriage-terminations",

    "evidence of a continuing stepparent-stepchild relationship": "step-relationship-continuing-evidence",
    "step-relationship-continuing-evidence": "step-relationship-continuing-evidence",

    "child beneficiary passport biographic page": "passport-beneficiary",
    "child's passport": "passport-beneficiary",
    "doc_child_passport": "passport-beneficiary",

    // F-4 (Sibling & Derivatives) Civil Document Mappings
    "applicant birth certificate": "birth-cert-beneficiary",
    "nikah nama and nadra marriage registration certificate": "nadra-mrc",
    "parents' marriage certificate (half-sibling / father link)": "parents-marriage-cert",
    "stepparent marriage or adoption records": "adoption-decree",
    "sibling and family relationship backup set": "relationship-evidence-backup",

    "police certificate (ages 16+ only)": "police-certificate-pakistan",
    "doc_police_cert": "police-certificate-pakistan",

    "passport-style photographs (2x2 inches)": "passport-photos",
    "doc_passport_photos": "passport-photos",

    "petitioner's proof of u.s. citizenship": "citizenship-proof-petitioner",
    "doc_citizenship": "citizenship-proof-petitioner",
    "petitioner-citizenship": "citizenship-proof-petitioner",

    // Sibling / F-4 Specific Mappings. Every key names the sibling relationship, so it never
    // captures an IR-2 / IR-5 title (their generic "parents' marriage certificate", "final
    // adoption decree", "family registration certificate" keep their own rows).
    "sibling's birth certificate": "birth-cert-beneficiary",
    "sibling beneficiary's birth certificate": "birth-cert-beneficiary",
    "sibling beneficiary birth certificate": "birth-cert-beneficiary",
    "beneficiary's birth certificate showing the common parent": "birth-cert-beneficiary",
    "doc_f4_beneficiary_birth_cert": "birth-cert-beneficiary",
    "petitioner's birth certificate showing the common parent": "birth-cert-petitioner",
    "doc_f4_petitioner_birth_cert": "birth-cert-petitioner",

    "family registration certificate (frc) showing both siblings": "sibling-family-registration-cert",
    "sibling family registration certificate": "sibling-family-registration-cert",
    "doc_f4_frc": "sibling-family-registration-cert",

    "siblings' parents' marriage certificate": "sibling-parents-marriage-cert",
    "common parents' marriage certificate": "sibling-parents-marriage-cert",
    "doc_f4_parents_marriage": "sibling-parents-marriage-cert",

    "father's marriage certificates to each sibling's mother": "sibling-father-marriage-certs",
    "doc_f4_father_marriages": "sibling-father-marriage-certs",

    "termination of the siblings' parents' prior marriages": "sibling-parent-prior-marriage-terminations",
    "doc_f4_parent_prior_marriages": "sibling-parent-prior-marriage-terminations",

    "sibling legitimation or bona fide father-child relationship evidence": "sibling-legitimation-evidence",
    "sibling legitimation evidence": "sibling-legitimation-evidence",
    "doc_f4_legitimation": "sibling-legitimation-evidence",

    "marriage certificate creating the stepsibling relationship": "sibling-step-marriage-cert",
    "stepsibling marriage certificate": "sibling-step-marriage-cert",
    "doc_f4_step_marriage": "sibling-step-marriage-cert",

    "adopted sibling's final adoption decree": "sibling-adoption-decree",
    "sibling adoption decree": "sibling-adoption-decree",
    "doc_f4_adoption_decree": "sibling-adoption-decree",

    "adopted sibling's legal custody and 2-year joint residence evidence": "sibling-adoption-custody-residence",
    "adopted sibling custody and joint residence evidence": "sibling-adoption-custody-residence",
    "doc_f4_adoption_custody_residence": "sibling-adoption-custody-residence",

    "secondary evidence of the sibling relationship": "sibling-secondary-relationship-evidence",
    "doc_f4_secondary_evidence": "sibling-secondary-relationship-evidence",

    "sibling beneficiary's marriage certificate (nikah nama / nadra mrc)": "f4-beneficiary-marriage-cert",
    "sibling beneficiary's marriage certificate": "f4-beneficiary-marriage-cert",
    "doc_f4_beneficiary_marriage": "f4-beneficiary-marriage-cert",

    // Exact matches from IR-1 journey JSON (lowercased for matching)
    "proof of u.s. citizenship": "citizenship-proof-petitioner",
    "beneficiary passport": "passport-beneficiary",
    "nikah nama (original)": "nikah-nama",
    "nadra marriage certificate": "nadra-mrc",
    "relationship evidence": "relationship-evidence-general",
    "prior marriage termination proof": "divorce-decree-beneficiary",
    translations: "certified-translations",
    "birth certificate": "birth-cert-beneficiary",
    "police character certificate": "police-certificate-pakistan",
    "passport photos": "passport-photos",

    // Supporting fallbacks
    // NOTE: the petitioner's I-02 entry is the combined "U.S. Passport/Birth
    // Certificate". Without this exact key the substring search below would pick
    // the longer "birth certificate" match (→ beneficiary birth cert), routing
    // the petitioner's passport to the wrong person and skipping passport OCR.
    "u.s. passport/birth certificate": "passport-petitioner",
    "u.s. passport or birth certificate (petitioner)": "passport-petitioner",
    "pakistani passport": "passport-beneficiary",
    "u.s. passport": "passport-petitioner",
    "passport biographic page": "passport-beneficiary",
    "nadra birth certificate": "birth-cert-beneficiary",
    "nikah nama": "nikah-nama",
    "union council marriage registration": "nadra-mrc",
    "marriage certificate": "nadra-mrc",
    "police certificate": "police-certificate-pakistan",
    "irs tax transcripts": "tax-returns-petitioner",
    "tax returns": "tax-returns-petitioner",
    "employment letter": "employment-letter",
    "pay stubs": "pay-stubs",
    "w-2 forms": "w2-forms",
    "bank statements": "bank-statements",
    "i-864 form": "i-864-affidavit",
    "marriage photos": "wedding-photos",
    "communication records": "communication-evidence",
    cnic: "cnic-beneficiary",
    "divorce decree": "divorce-decree-beneficiary",
    "talaq nama": "divorce-decree-beneficiary",
    "translated nikah nama": "nikah-nama-translation",
    "translated nadra mrc": "nadra-mrc-translation",
    "translated birth certificate": "birth-cert-translation",
    "translated divorce decree": "divorce-decree-translation",
    "other translated": "certified-translations",
    translation: "certified-translations",
  };

  // Try exact match first
  if (mapping[normalized]) return mapping[normalized];

  // Try substring matches, preferring longer (more specific) keys first
  const sortedKeys = Object.keys(mapping).sort((a, b) => b.length - a.length);
  for (const key of sortedKeys) {
    if (normalized.includes(key)) return mapping[key];
  }

  // Try to find in ALL_DOCUMENTS by name (fallback). F-4-only rows join the fuzzy match only
  // when the name itself is about the sibling case: their long titles ("Siblings' Parents'
  // Marriage Certificate") would otherwise outrank the IR-2 / IR-5 row for a short or generic
  // name like "Parents' Marriage" or "Legal Custody".
  const mentionsF4Case = /sibling|derivative|\bf-?4\b/.test(normalized);
  const allMatches = ALL_DOCUMENTS.filter(
    (d) =>
      (mentionsF4Case || !isF4OnlyDocument(d)) &&
      (normalized.includes(d.name.toLowerCase()) || d.name.toLowerCase().includes(normalized))
  );

  if (allMatches.length > 0) {
    // Return the one with the longest name match to be most specific
    return allMatches.sort((a, b) => b.name.length - a.name.length)[0].id;
  }

  return "misc-document";
}

export const FRIENDLY_JOURNEY_NAMES: Record<string, string> = {
  ir1: "IR-1 Spouse Visa Journey",
  "ir-1": "IR-1 Spouse Visa Journey",
  "IR-1": "IR-1 Spouse Visa Journey",
  ir5: "IR-5 Parent Visa Journey",
  "ir-5": "IR-5 Parent Visa Journey",
  "IR-5": "IR-5 Parent Visa Journey",
  ir2: "IR-2 Child Visa Journey",
  "ir-2": "IR-2 Child Visa Journey",
  "IR-2": "IR-2 Child Visa Journey",
  f4: "F-4 Sibling Visa Journey",
  "f-4": "F-4 Sibling Visa Journey",
  "F-4": "F-4 Sibling Visa Journey",
  cr1: "CR-1 Spouse Visa Journey",
  "cr-1": "CR-1 Spouse Visa Journey",
  "CR-1": "CR-1 Spouse Visa Journey",
  f4: "F-4 Sibling Visa Journey",
  "f-4": "F-4 Sibling Visa Journey",
  "F-4": "F-4 Sibling Visa Journey",
};

export function getFriendlyJourneyName(journeyType: string, defaultName?: string): string {
  if (!journeyType) return defaultName || "Immigration Journey";
  const baseVisa = getBaseVisaCategory(journeyType);
  // Unresolvable category: fall back to the provided journey name / a neutral label rather
  // than rendering "UNKNOWN Journey".
  if (baseVisa === UNKNOWN_VISA_CATEGORY) return defaultName || "Immigration Journey";
  const key = baseVisa.toLowerCase().replace(/[^a-z0-9]/g, "");
  return FRIENDLY_JOURNEY_NAMES[key] || defaultName || `${baseVisa} Journey`;
}

/** Minimal candidate shape needed to label a journey (subset of CandidateProfile). */
export interface CandidateLike {
  id: string;
  categorySlot?: number;
  label?: string;
  fullName?: string;
  visaCategory?: string;
}

/**
 * Find the candidate roster entry that owns a given journey, by matching the journey's
 * `journey_type` to the candidate's derived journey key (candidate-1 -> base "ir5",
 * candidate-2 -> "ir5_candidate2", ...). Returns null when there is no roster match
 * (e.g. a legacy journey with no candidate, or a single-candidate account).
 */
export function getCandidateForJourneyType(
  journeyType: string,
  candidates?: CandidateLike[] | null
): CandidateLike | null {
  if (!journeyType || !candidates || candidates.length === 0) return null;
  const base = getBaseVisaCategory(journeyType);
  // Matched on the candidate's category slot (lib/candidate/candidateKeys.ts), so the
  // first IR-2 child owns "ir2" even when its account-wide id is candidate-3.
  const byKey = candidates.find((c) => {
    const candBase = c.visaCategory || base;
    return isSameJourneyType(
      getJourneyKeyForCandidate({ ...c, visaCategory: candBase }),
      journeyType
    );
  });
  if (byKey) return byKey;

  // Fallback by relation, only for a category's slot-1 (unsuffixed) journey, so a
  // candidate whose stored visaCategory is stale still labels its own base journey.
  // A suffixed key (ir2_candidate2) never falls back: that would name the wrong child.
  if (parseJourneyKey(journeyType).slot !== 1) return null;
  if (base === "IR-1" || base === "CR-1") {
    return candidates.find((c) => (c as any).relation === "Spouse") || null;
  }
  if (base === "IR-2" || base === "CR-2") {
    return candidates.find((c) => (c as any).relation === "Child") || null;
  }
  if (base === "F-4") {
    return candidates.find((c) => (c as { relation?: string }).relation === "Sibling") || null;
  }
  return null;
}

/**
 * Short human identity for a candidate journey, used to disambiguate two journeys of the
 * SAME base category (e.g. two IR-5 parents). Prefers the user-typed name and always keeps
 * the numbered label so the user can tell Candidate 1 from Candidate 2:
 *   - named:   "Candidate 2 - Nadeem"
 *   - unnamed: "Candidate 2"
 * Returns null when the journey has no matching candidate (nothing to disambiguate).
 */
export function getCandidateJourneyTag(
  journeyType: string,
  candidates?: CandidateLike[] | null
): string | null {
  if (!isMultiCandidateCategory(journeyType)) return null;
  const cand = getCandidateForJourneyType(journeyType, candidates);
  if (!cand) return null;
  const name = (cand.fullName || "").trim();
  const label = (cand.label || "").trim();
  if (name && label) return `${label} - ${name}`;
  return name || label || null;
}

/**
 * Resolves the dynamic display name for a Document Vault card corresponding to a journey.
 * If the candidate has a user-saved fullName, returns that name.
 * If no name is set, falls back to a placeholder like "Candidate 1" or "Candidate 2" based on their order.
 */
export function getCandidateDisplayNameForJourney(
  journeyType: string,
  candidates?: CandidateLike[] | null
): string {
  const cand = getCandidateForJourneyType(journeyType, candidates);
  if (cand) {
    const trimmedName = (cand.fullName || "").trim();
    const DEFAULT_NAME_RE = /^(mother|father|child|spouse|sibling|stepparent|adoptive ?parent)\s*\d*$/i;
    if (trimmedName && !DEFAULT_NAME_RE.test(trimmedName)) {
      return trimmedName;
    }
    if (cand.label && !DEFAULT_NAME_RE.test(cand.label)) {
      return cand.label;
    }
    const slot = getCandidateSlot(cand);
    const base = getBaseVisaCategory(journeyType);
    if (base === "IR-1" || base === "CR-1") return "Spouse";
    if (base === "IR-2" || base === "CR-2") return slot > 1 ? `Child ${slot}` : "Child";
    if (base === "IR-5") return `Parent ${slot}`;
    if (base === "F-4") return slot > 1 ? `Sibling ${slot}` : "Sibling";
    return `Candidate ${slot}`;
  }

  // Fallback from journey_type string if candidate not in roster
  const base = getBaseVisaCategory(journeyType);
  if (base === "IR-1" || base === "CR-1") return "Spouse";
  if (base === "IR-2" || base === "CR-2") return "Child";
  if (base === "F-4") return "Sibling";
  if (base === "IR-5") {
    const match = (journeyType || "").toLowerCase().match(/candidate[-_]?(\d+)/);
    const num = match ? match[1] : "1";
    return `Parent ${num}`;
  }

  const match = (journeyType || "").toLowerCase().match(/candidate[-_]?(\d+)/);
  const num = match ? match[1] : "1";
  return `Candidate ${num}`;
}

/**
 * Resolves the candidate identity tag to display in brackets on a Document Vault card.
 * e.g., "Candidate 1", "Candidate 2 - Nadeem", "Candidate 1 - Fatima"
 * Used to distinguish multiple same journeys with different candidates.
 */
export function resolveCandidateCardTag(
  journeyType: string,
  candidates?: CandidateLike[] | null
): string | null {
  if (!isMultiCandidateCategory(journeyType)) {
    return null;
  }

  const candTag = getCandidateJourneyTag(journeyType, candidates);
  if (candTag) return candTag;

  const match = (journeyType || "").toLowerCase().match(/candidate[-_]?(\d+)/);
  if (match) {
    return `Candidate ${match[1]}`;
  }

  const base = getBaseVisaCategory(journeyType);
  if (base === "IR-5" || base === "IR-2" || base === "CR-2" || base === "F-4") {
    return "Candidate 1";
  }

  return null;
}

/**
 * Canonical de-dupe key for a journey: base visa category + candidate number.
 *
 * A raw string compare (`ir5` vs `ir5-journey` vs `IR-5`) leaves near-duplicate rows of the
 * SAME journey intact, so the same category renders twice (e.g. in the cross-share list).
 * Collapsing on the base category fixes that, while the candidate number keeps genuinely
 * distinct siblings apart (`ir5` = candidate-1, `ir5_candidate-2` = candidate-2 stay separate).
 * Unknown categories (student visas, etc.) fall back to the old normalized-string key.
 */
function journeyDedupeKey(journeyType?: string | null): string {
  const raw = journeyType || "";
  const base = getBaseVisaCategory(raw);
  const candMatch = raw.toLowerCase().match(/candidate[-_ ]?(\d+)/);
  const cand = candMatch ? candMatch[1] : "";
  const baseKey =
    base === UNKNOWN_VISA_CATEGORY
      ? raw.toLowerCase().replace(/[^a-z0-9]/g, "")
      : base.toLowerCase().replace(/[^a-z0-9]/g, "");
  return `${baseKey}#${cand}`;
}

/**
 * De-duplicate a list of journeys by their canonical journey identity (base category +
 * candidate number), keeping the first occurrence. Guards the cross-share list and the vault
 * card grid against duplicate/variant journey rows (the per-row filter only compares each
 * journey to the ACTIVE one, never to its siblings, so without this two rows of the same
 * journey would both render).
 */
export function dedupeJourneysByType<T extends { journey_type?: string | null }>(
  journeys: T[]
): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const j of journeys) {
    const key = journeyDedupeKey(j.journey_type);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(j);
  }
  return out;
}

export const JOURNEY_TYPE_TO_VISA: Record<string, string> = {
  ir1: "IR-1",
  "ir-1": "IR-1",
  "IR-1": "IR-1",
  ir5: "IR-5",
  "ir-5": "IR-5",
  "IR-5": "IR-5",
  ir2: "IR-2",
  "ir-2": "IR-2",
  "IR-2": "IR-2",
  f4: "F-4",
  "f-4": "F-4",
  "F-4": "F-4",
  cr1: "CR-1",
  "cr-1": "CR-1",
  "CR-1": "CR-1",
  f4: "F-4",
  "f-4": "F-4",
  "F-4": "F-4",
};

export function journeyTypeToVisaCategory(journeyType: string): VisaCategory | null {
  if (!journeyType) return null;
  const base = getBaseVisaCategory(journeyType);
  // Treat an unresolved category as "no category" (null) so isDocumentApplicableToJourney
  // stays permissive (shows all docs) for a journey we cannot classify, rather than matching
  // it against applicableVisas and hiding everything.
  return base === UNKNOWN_VISA_CATEGORY ? null : base;
}

export function isSameJourneyType(typeA?: string | null, typeB?: string | null): boolean {
  if (!typeA || !typeB) return false;
  // Compare canonical journey identity (base category + candidate number) so variants of the
  // same journey ("ir5" / "ir5-journey" / "IR-5") count as equal, while distinct candidates
  // ("ir5" vs "ir5_candidate-2") stay different. Keeps the active journey (and any duplicate
  // row of it) out of the cross-share list.
  return journeyDedupeKey(typeA) === journeyDedupeKey(typeB);
}

export function isDocumentApplicableToJourney(
  documentDefId: string,
  documentName: string,
  journeyType: string
): boolean {
  if (!journeyType) return true;

  const visaCategory = journeyTypeToVisaCategory(journeyType);
  if (!visaCategory) return true;

  // 1. Resolve document definition from ID or custom name
  let targetId = documentDefId;
  if (documentDefId.startsWith("dynamic-")) {
    const mapped = mapDocumentNameToId(documentName);
    if (mapped && mapped !== "misc-document") {
      targetId = mapped;
    }
  }

  const doc = ALL_DOCUMENTS.find((d) => d.id === targetId);

  // 2. Check static rules (applicableVisas, requiredWhen)
  if (doc) {
    if (doc.applicableVisas && doc.applicableVisas.length > 0) {
      if (!doc.applicableVisas.includes(visaCategory)) {
        return false;
      }
    }

    if (doc.requiredWhen?.visaCategories && doc.requiredWhen.visaCategories.length > 0) {
      if (!doc.requiredWhen.visaCategories.includes(visaCategory)) {
        return false;
      }
    }

    // Spouse-relationship specific categories/documents should be hidden for parent (IR-5) and child (IR-2)
    // UNLESS the document explicitly defines this visa category in its applicableVisas.
    if (doc.category === "RELATIONSHIP" && !["IR-1", "CR-1"].includes(visaCategory)) {
      if (!doc.applicableVisas || !doc.applicableVisas.includes(visaCategory)) {
        return false;
      }
    }
  }

  // 3. Fallback check for category of dynamic slots
  if (documentDefId.startsWith("dynamic-")) {
    const parts = documentDefId.split("-");
    const category = parts.length >= 2 ? parts[1] : "";
    if (category === "RELATIONSHIP" && !["IR-1", "CR-1"].includes(visaCategory)) {
      return false;
    }
  }

  return true;
}

let cachedJourneys: any[] | null = null;
let journeyFetchPromise: Promise<any[]> | null = null;

export function getCachedUserJourneys(): any[] | null {
  return cachedJourneys;
}

export function setCachedUserJourneys(journeys: any[]) {
  if (Array.isArray(journeys) && journeys.length > 0) {
    cachedJourneys = journeys;
  }
}

export async function fetchUserJourneysCached(): Promise<any[]> {
  if (cachedJourneys && cachedJourneys.length > 0) {
    if (typeof window !== "undefined") {
      fetch("/api/journeys")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.data) {
            const journeys = data.data.map((item: any) => item.journey ?? item);
            cachedJourneys = journeys;
          }
        })
        .catch(() => {});
    }
    return cachedJourneys;
  }

  if (journeyFetchPromise) {
    return journeyFetchPromise;
  }

  journeyFetchPromise = (async () => {
    try {
      const res = await fetch("/api/journeys");
      if (!res.ok) throw new Error("Failed to fetch journeys");
      const data = await res.json();
      const journeys: any[] = (data.data ?? []).map((item: any) => item.journey ?? item);
      cachedJourneys = journeys;
      return journeys;
    } finally {
      journeyFetchPromise = null;
    }
  })();

  return journeyFetchPromise;
}

export function syncQuestionnaireAnswersToFlags(
  answers: Record<string, any>
): ScenarioFlags {
  const flags: ScenarioFlags = {};
  if (!answers || typeof answers !== "object") return flags;

  const petEnd = String(answers.petitioner_marriage_end || "").toLowerCase();
  const benEnd = String(answers.beneficiary_marriage_end || "").toLowerCase();

  if (petEnd === "death" || benEnd === "death") {
    flags.prior_spouse_death = true;
  }
  if (petEnd || answers.prior_marriage_petitioner === "yes" || answers.prior_marriage_petitioner === true) {
    flags.prior_marriage_petitioner = true;
  }
  if (benEnd || answers.prior_marriage_beneficiary === "yes" || answers.prior_marriage_beneficiary === true) {
    flags.prior_marriage_beneficiary = true;
  }

  if (answers.name_change === "yes" || answers.name_change === true) {
    flags.name_change_any_party = true;
  } else if (answers.name_change === "no" || answers.name_change === false) {
    flags.name_change_any_party = false;
  }

  if (answers.has_children === "yes" || answers.has_children === true) {
    flags.has_children = true;
  } else if (answers.has_children === "no" || answers.has_children === false) {
    flags.has_children = false;
  }

  if (
    answers.joint_sponsor === "yes" ||
    answers.joint_sponsor === "unsure" ||
    answers.joint_sponsor === true
  ) {
    flags.joint_sponsor_used = true;
  } else if (answers.joint_sponsor === "no" || answers.joint_sponsor === false) {
    flags.joint_sponsor_used = false;
  }

  if (answers.military_service === "yes" || answers.military_service === true) {
    flags.military_service = true;
  } else if (answers.military_service === "no" || answers.military_service === false) {
    flags.military_service = false;
  }

  if (answers.criminal_history === "yes" || answers.criminal_history === true) {
    flags.criminal_history = true;
  } else if (answers.criminal_history === "no" || answers.criminal_history === false) {
    flags.criminal_history = false;
  }

  if (answers.relationship_type) {
    flags.relationship_type = answers.relationship_type;
  }
  if (answers.stepparent_bio_parent_prior_marriages === "yes" || answers.stepparent_bio_parent_prior_marriages === true) {
    flags.stepparent_bio_parent_prior_marriages = true;
  }
  if (answers.name_discrepancy === "yes" || answers.name_discrepancy === true) {
    flags.name_discrepancy = true;
    flags.name_change_any_party = true;
  }
  if (answers.primary_record_available === "no" || answers.primary_record_available === false) {
    flags.primary_record_available = false;
  }
  if (answers.parent_prior_marriages === "yes" || answers.parent_prior_marriages === true) {
    flags.parent_prior_marriages = true;
  }
  if (answers.child_relationship_type) {
    flags.child_relationship_type = answers.child_relationship_type;
  }
  if (answers.child_custody_or_consent_required === "yes" || answers.child_custody_or_consent_required === true) {
    flags.child_custody_or_consent_required = true;
  }
  if (answers.child_prior_marriages === "yes" || answers.child_prior_marriages === true) {
    flags.child_prior_marriages = true;
  }
  if (answers.step_relationship_ended === "yes" || answers.step_relationship_ended === true) {
    flags.step_relationship_ended = true;
  }
  if (answers.child_age_16_or_older === "yes" || answers.child_age_16_or_older === true) {
    flags.child_age_16_or_older = true;
  }

  // F-4 (sibling). Keys match VISA_FLAG_REGISTRY["F-4"]; the chapter questionnaires store
  // answers under these names so the vault picks up the right relationship evidence.
  if (answers.f4_sibling_relationship) {
    flags.f4_sibling_relationship = answers.f4_sibling_relationship;
  }
  const yesNoF4Flags = [
    "f4_born_out_of_wedlock",
    "f4_parent_prior_marriages",
    "f4_primary_record_unavailable",
    "f4_derivative_spouse",
    "f4_derivative_child_16_or_older",
  ] as const;
  for (const key of yesNoF4Flags) {
    if (answers[key] === "yes" || answers[key] === true) flags[key] = true;
    else if (answers[key] === "no" || answers[key] === false) flags[key] = false;
  }

  return flags;
}
