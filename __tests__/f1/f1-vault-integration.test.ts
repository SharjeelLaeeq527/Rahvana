/**
 * F-1 Document Vault integration. The F-1 checklist items are linked to vault documents through
 * the same title mapper every other category uses (mapDocumentNameToId). These tests check that
 * the F-1 checklist items resolve to vault documents that apply to F-1, and that the vault's
 * required list for F-1 includes the core student documents.
 */
import f1 from "@/data/visa-category/f-1.json";
import { mapDocumentNameToId, journeyTypeToVisaCategory } from "@/lib/document-vault/journey-mapping";
import { ALL_DOCUMENTS } from "@/lib/document-vault/document-definitions";
import { generateRequiredDocuments } from "@/lib/document-vault/personalization-engine";
import type { DocumentVaultConfig } from "@/lib/document-vault/types";

type Item = { id: string; title: string };
type Group = { items: Item[] };
type StepLike = { step_key: string; tool_data?: { doc_gathering?: { groups: Group[] } } };

const steps = (f1 as unknown as { chapters: Array<{ chapter_key: string; steps: StepLike[] }> }).chapters.find((c) => c.chapter_key === "chapter_3")!.steps;
const checklistItems = steps.flatMap((s) =>
  (s.tool_data?.doc_gathering?.groups ?? []).flatMap((g) => g.items)
);

const F1 = "F-1 Student Visa";

describe("F-1 checklist to vault mapping", () => {
  it("maps the core student documents to their vault definitions", () => {
    const expected: Record<string, string> = {
      "DS-160 Confirmation Page": "ds-160-confirmation",
      "MRV Visa Fee Payment Receipt": "mrv-fee-receipt",
      "Original Form I-20": "form-i20",
      "SEVIS I-901 Fee Receipt": "sevis-fee-receipt",
      "Visa Interview Appointment": "visa-interview-appointment",
      "Passport with the F-1 visa": "passport-beneficiary",
      "Scholarship Letter": "scholarship-letter",
      "Loan Approval Letter": "loan-approval-letter",
      "Financial Sponsor Letter": "financial-sponsor-letter",
      "Proof of Home Country Ties": "proof-home-country-ties",
      "Bank statements": "bank-statements",
    };
    for (const [title, id] of Object.entries(expected)) {
      expect({ title, id: mapDocumentNameToId(title) }).toEqual({ title, id });
    }
  });

  it("maps every vault-linked F-1 item to a definition that applies to F-1", () => {
    const linked = checklistItems
      .map((i) => mapDocumentNameToId(i.title))
      .filter((id) => id !== "misc-document");
    expect(linked.length).toBeGreaterThan(0);
    for (const id of new Set(linked)) {
      const def = ALL_DOCUMENTS.find((d) => d.id === id);
      expect(def).toBeDefined();
      expect(def!.applicableVisas ?? []).toContain(F1);
    }
  });

  it("gives every checklist item a unique id (checklist status is keyed by id)", () => {
    const ids = checklistItems.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("does not leave the passport item unmatched because of the word photocopy", () => {
    const item = checklistItems.find((i) => i.id === "passport")!;
    expect(mapDocumentNameToId(item.title)).toBe("passport-beneficiary");
  });
});

describe("F-1 vault configuration", () => {
  it("resolves the F1 journey type to the F-1 vault category", () => {
    expect(journeyTypeToVisaCategory("F1")).toBe(F1);
    expect(journeyTypeToVisaCategory("f1")).toBe(F1);
  });

  it("lists the core F-1 documents as required in the vault", () => {
    const config = { visaCategory: F1, scenarioFlags: {} } as unknown as DocumentVaultConfig;
    const required = generateRequiredDocuments(config, true, []).filter((d) => d.required).map((d) => d.id);
    for (const id of ["ds-160-confirmation", "mrv-fee-receipt", "form-i20", "sevis-fee-receipt", "passport-beneficiary"]) {
      expect(required).toContain(id);
    }
  });
});
