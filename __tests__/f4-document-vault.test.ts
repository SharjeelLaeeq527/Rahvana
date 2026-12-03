// F-4 (sibling of a U.S. citizen) Document Vault: document set, conditions, labels,
// name mapping, journey applicability and cross-candidate sharing.

import { ALL_DOCUMENTS } from "@/lib/document-vault/document-definitions";
import { VISA_FLAG_REGISTRY } from "@/lib/document-vault/flag-registry";
import { generateRequiredDocuments } from "@/lib/document-vault/personalization-engine";
import {
  getCandidateDisplayNameForJourney,
  getFriendlyJourneyName,
  isDocumentApplicableToJourney,
  journeyTypeToVisaCategory,
  mapDocumentNameToId,
  resolveCandidateCardTag,
  syncQuestionnaireAnswersToFlags,
} from "@/lib/document-vault/journey-mapping";
import { isDocumentShareableAcrossCandidates } from "@/lib/document-vault/candidate-sharing";
import type { DocumentVaultConfig, ScenarioFlags, VisaCategory } from "@/lib/document-vault/types";

function vault(visaCategory: VisaCategory, scenarioFlags: ScenarioFlags = {}) {
  const config = { userId: "u", visaCategory, scenarioFlags } as DocumentVaultConfig;
  return generateRequiredDocuments(config, true, []);
}
const ids = (visaCategory: VisaCategory, flags: ScenarioFlags = {}) =>
  vault(visaCategory, flags).map((d) => d.id);

const F4_ONLY_IDS = ALL_DOCUMENTS.filter(
  (d) => d.applicableVisas?.length === 1 && d.applicableVisas[0] === "F-4"
).map((d) => d.id);

describe("F-4 vault: baseline documents", () => {
  const base = ids("F-4");

  it("includes the common-parent proof, beneficiary identity and sponsor documents", () => {
    for (const id of [
      "birth-cert-petitioner",
      "birth-cert-beneficiary",
      "citizenship-proof-petitioner",
      "passport-beneficiary",
      "cnic-beneficiary",
      "police-certificate-pakistan",
      "medical-exam-ds2019",
      "passport-photos",
      "i-864-affidavit",
      "ds-260",
      "sibling-family-registration-cert",
    ]) {
      expect(base).toContain(id);
    }
  });

  it("counts both birth certificates as required", () => {
    const docs = vault("F-4");
    expect(docs.find((d) => d.id === "birth-cert-petitioner")?.required).toBe(true);
    expect(docs.find((d) => d.id === "birth-cert-beneficiary")?.required).toBe(true);
  });

  it("never shows spouse (IR-1), parent (IR-5) or child (IR-2) rows", () => {
    for (const id of [
      "nikah-nama",
      "nadra-mrc",
      "i-130a-supplemental",
      "relationship-evidence-general",
      "parent-mrc",
      "parents-marriage-cert",
      "father-child-bona-fide",
      "adoption-decree",
      "nadra-crc",
      "family-registration-cert",
      "child-marital-status-attestation",
      "child-parents-marriage-cert",
    ]) {
      expect(base).not.toContain(id);
    }
  });

  it("hides every conditional sibling / derivative row until its situation is set", () => {
    for (const id of F4_ONLY_IDS.filter((x) => x !== "sibling-family-registration-cert")) {
      expect(base).not.toContain(id);
    }
  });
});

describe("F-4 vault: relationship paths", () => {
  it("full siblings: parents' marriage certificate as supporting evidence", () => {
    const docs = vault("F-4", { f4_sibling_relationship: "full_siblings" });
    const row = docs.find((d) => d.id === "sibling-parents-marriage-cert");
    expect(row).toBeDefined();
    expect(row?.required).toBe(false);
  });

  it("half siblings through the father: father's marriages to each mother", () => {
    expect(ids("F-4", { f4_sibling_relationship: "paternal_half" })).toContain(
      "sibling-father-marriage-certs"
    );
  });

  it("half siblings through the mother: no father-side marriage rows", () => {
    const list = ids("F-4", { f4_sibling_relationship: "maternal_half" });
    expect(list).not.toContain("sibling-father-marriage-certs");
    expect(list).not.toContain("sibling-parents-marriage-cert");
  });

  it("stepsiblings: the marriage that created the step-relationship", () => {
    expect(ids("F-4", { f4_sibling_relationship: "step_siblings" })).toContain(
      "sibling-step-marriage-cert"
    );
  });

  it("adopted sibling: decree plus custody and joint residence", () => {
    const list = ids("F-4", { f4_sibling_relationship: "adopted" });
    expect(list).toContain("sibling-adoption-decree");
    expect(list).toContain("sibling-adoption-custody-residence");
  });

  it("situation flags add legitimation, prior-marriage and secondary evidence", () => {
    const list = ids("F-4", {
      f4_born_out_of_wedlock: true,
      f4_parent_prior_marriages: true,
      f4_primary_record_unavailable: true,
    });
    expect(list).toContain("sibling-legitimation-evidence");
    expect(list).toContain("sibling-parent-prior-marriage-terminations");
    expect(list).toContain("sibling-secondary-relationship-evidence");
  });
});

describe("F-4 vault: derivatives", () => {
  it("a derivative spouse adds the marriage certificate and the spouse's own documents", () => {
    const list = ids("F-4", { f4_derivative_spouse: true });
    for (const id of [
      "f4-beneficiary-marriage-cert",
      "f4-derivative-spouse-passport",
      "f4-derivative-spouse-birth-cert",
      "f4-derivative-spouse-police-cert",
    ]) {
      expect(list).toContain(id);
    }
  });

  it("derivative children add birth certificates and passports; police only for 16+", () => {
    const young = ids("F-4", { has_children: true });
    expect(young).toContain("children-birth-certs");
    expect(young).toContain("children-passports");
    expect(young).not.toContain("f4-derivative-children-police-certs");

    const older = ids("F-4", { has_children: true, f4_derivative_child_16_or_older: true });
    expect(older).toContain("f4-derivative-children-police-certs");
  });
});

describe("F-4 vault: labels", () => {
  it("renames shared rows for the sibling case", () => {
    const docs = vault("F-4", { has_children: true });
    const name = (id: string) => docs.find((d) => d.id === id)?.name;
    expect(name("birth-cert-beneficiary")).toBe("Sibling Beneficiary's Birth Certificate");
    expect(name("birth-cert-petitioner")).toBe(
      "Petitioner's Birth Certificate (Showing the Common Parent)"
    );
    expect(name("children-birth-certs")).toBe("Derivative Children's Birth Certificates");
  });

  it("keeps every vault row name unique within its category", () => {
    const docs = vault("F-4", {
      f4_sibling_relationship: "full_siblings",
      f4_born_out_of_wedlock: true,
      f4_parent_prior_marriages: true,
      f4_primary_record_unavailable: true,
      f4_derivative_spouse: true,
      has_children: true,
      f4_derivative_child_16_or_older: true,
    });
    const keys = docs.map((d) => `${d.category}-${d.name.toLowerCase()}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("uses plain ASCII in every F-4 row (no curly quotes, dashes or ellipsis)", () => {
    for (const d of ALL_DOCUMENTS.filter((x) => F4_ONLY_IDS.includes(x.id))) {
      expect(`${d.name} ${d.description}`).toMatch(/^[\x20-\x7E]*$/);
    }
  });
});

describe("F-4 vault: other categories are unaffected", () => {
  it("no F-4-only row appears in IR-1, CR-1, IR-2, CR-2 or IR-5 vaults", () => {
    const everything: ScenarioFlags = {
      f4_sibling_relationship: "adopted",
      f4_born_out_of_wedlock: true,
      f4_parent_prior_marriages: true,
      f4_primary_record_unavailable: true,
      f4_derivative_spouse: true,
      f4_derivative_child_16_or_older: true,
      has_children: true,
    };
    for (const cat of ["IR-1", "CR-1", "IR-2", "CR-2", "IR-5"] as VisaCategory[]) {
      const list = ids(cat, everything);
      for (const id of F4_ONLY_IDS) expect(list).not.toContain(id);
    }
  });

  it("IR-5 keeps its own petitioner birth certificate label", () => {
    const row = vault("IR-5").find((d) => d.id === "birth-cert-petitioner");
    expect(row?.name).toBe("Petitioner's Birth Certificate");
  });
});

describe("F-4 vault: flags contract", () => {
  it("every flag an F-4 row depends on can be set from the F-4 flag registry", () => {
    const registryKeys = new Set(
      (VISA_FLAG_REGISTRY["F-4"] || []).flatMap((g) => g.fields.map((f) => String(f.key)))
    );
    for (const d of ALL_DOCUMENTS.filter((x) => F4_ONLY_IDS.includes(x.id))) {
      for (const key of Object.keys(d.requiredWhen?.scenarioFlags || {})) {
        expect(registryKeys).toContain(key);
      }
    }
  });

  it("questionnaire answers map onto F-4 flags", () => {
    expect(
      syncQuestionnaireAnswersToFlags({
        f4_sibling_relationship: "paternal_half",
        f4_derivative_spouse: "yes",
        f4_born_out_of_wedlock: "no",
        f4_primary_record_unavailable: true,
      })
    ).toMatchObject({
      f4_sibling_relationship: "paternal_half",
      f4_derivative_spouse: true,
      f4_born_out_of_wedlock: false,
      f4_primary_record_unavailable: true,
    });
  });
});

describe("F-4 vault: journey association", () => {
  it("resolves every F-4 journey key to the F-4 vault category", () => {
    for (const key of ["F4", "f4", "f-4", "f4_candidate2", "f4_candidate-3"]) {
      expect(journeyTypeToVisaCategory(key)).toBe("F-4");
    }
  });

  it("applies F-4 rows only to F-4 journeys (every candidate slot)", () => {
    const row = ALL_DOCUMENTS.find((d) => d.id === "sibling-father-marriage-certs")!;
    expect(isDocumentApplicableToJourney(row.id, row.name, "f4")).toBe(true);
    expect(isDocumentApplicableToJourney(row.id, row.name, "f4_candidate2")).toBe(true);
    for (const other of ["ir1", "cr1", "ir2", "ir5", "ir5_candidate2"]) {
      expect(isDocumentApplicableToJourney(row.id, row.name, other)).toBe(false);
    }
  });

  it("does not apply parent (IR-5) or child (IR-2) rows to an F-4 journey", () => {
    for (const id of ["parent-mrc", "parents-marriage-cert", "nadra-crc", "child-adoption-decree"]) {
      const row = ALL_DOCUMENTS.find((d) => d.id === id)!;
      expect(isDocumentApplicableToJourney(row.id, row.name, "f4")).toBe(false);
    }
  });

  it("maps the F-4 journey's sibling titles to the sibling rows", () => {
    expect(mapDocumentNameToId("Siblings' Parents' Marriage Certificate")).toBe("sibling-parents-marriage-cert");
    expect(mapDocumentNameToId("Father's Marriage Certificates to Each Sibling's Mother")).toBe(
      "sibling-father-marriage-certs"
    );
    expect(mapDocumentNameToId("Adopted Sibling's Final Adoption Decree")).toBe("sibling-adoption-decree");
  });

  it("applies the shared rows the F-4 journey steps reference by name", () => {
    // Derivative-child documents in f-4.json use these IR-5 / IR-2 titles, so the rows also list F-4.
    for (const id of ["adoption-decree", "child-custody-order-consent"]) {
      const row = ALL_DOCUMENTS.find((d) => d.id === id)!;
      expect(row.applicableVisas).toContain("F-4");
      expect(isDocumentApplicableToJourney(row.id, row.name, "f4")).toBe(true);
    }
  });

  it("names F-4 journeys and their candidates", () => {
    expect(getFriendlyJourneyName("f4_candidate2")).toBe("F-4 Sibling Visa Journey");
    expect(getCandidateDisplayNameForJourney("f4", [])).toBe("Sibling");
    expect(
      getCandidateDisplayNameForJourney("f4_candidate2", [
        { id: "candidate-4", categorySlot: 2, visaCategory: "F-4", fullName: "Ayesha" },
      ])
    ).toBe("Ayesha");
    expect(resolveCandidateCardTag("f4", [])).toBe("Candidate 1");
  });
});

describe("F-4 vault: document name mapping", () => {
  it("maps every F-4 row's own name back to that row", () => {
    for (const d of ALL_DOCUMENTS.filter((x) => F4_ONLY_IDS.includes(x.id))) {
      expect(mapDocumentNameToId(d.name)).toBe(d.id);
    }
  });

  it("maps the doc_f4_* keys and derivative names", () => {
    expect(mapDocumentNameToId("doc_f4_father_marriages")).toBe("sibling-father-marriage-certs");
    expect(mapDocumentNameToId("doc_f4_frc")).toBe("sibling-family-registration-cert");
    expect(mapDocumentNameToId("Sibling's Birth Certificate")).toBe("birth-cert-beneficiary");
    expect(mapDocumentNameToId("Derivative spouse passport")).toBe("f4-derivative-spouse-passport");
    expect(mapDocumentNameToId("Derivative children's passports")).toBe("children-passports");
    expect(mapDocumentNameToId("Derivative child police certificate")).toBe(
      "f4-derivative-children-police-certs"
    );
  });

  it("leaves the IR-2 / IR-5 / IR-1 names on their own rows", () => {
    expect(mapDocumentNameToId("Parents' Marriage Certificate")).toBe("parents-marriage-cert");
    expect(mapDocumentNameToId("Parents' Marriage")).toBe("parents-marriage-cert");
    expect(mapDocumentNameToId("Final Adoption Decree")).toBe("adoption-decree");
    expect(mapDocumentNameToId("Legal Custody")).toBe("adoption-custody-residence");
    expect(mapDocumentNameToId("Family Registration Certificate (FRC)")).toBe(
      "family-registration-cert"
    );
    expect(mapDocumentNameToId("Beneficiary Passport")).toBe("passport-beneficiary");
    expect(mapDocumentNameToId("Police Certificate")).toBe("police-certificate-pakistan");
  });
});

describe("F-4 vault: sharing between siblings", () => {
  const def = (id: string) => ALL_DOCUMENTS.find((d) => d.id === id)!;

  it("shares the family-level records a petitioner uses for every sibling", () => {
    for (const id of [
      "sibling-family-registration-cert",
      "sibling-parents-marriage-cert",
      "sibling-father-marriage-certs",
      "birth-cert-petitioner",
    ]) {
      expect(isDocumentShareableAcrossCandidates(def(id))).toBe(true);
    }
  });

  it("keeps each sibling's own and derivative documents private to that case", () => {
    for (const id of [
      "birth-cert-beneficiary",
      "sibling-adoption-decree",
      "f4-beneficiary-marriage-cert",
      "f4-derivative-spouse-passport",
      "f4-derivative-children-police-certs",
    ]) {
      expect(isDocumentShareableAcrossCandidates(def(id))).toBe(false);
    }
  });
});
