import {
  extractedFieldSchema,
  i20AmountValueSchema,
  i20DateValueSchema,
  isSafeEvidenceSnippet,
} from "@/lib/document-ocr/sharedExtraction";

describe("shared document extraction schemas", () => {
  it("validates a structured extracted field", () => {
    const result = extractedFieldSchema.safeParse({
      value: "N1234567890",
      normalizedValue: "N1234567890",
      originalValue: "N1234567890",
      status: "extracted",
      evidence: [{ page: 1, text: "SEVIS ID: N1234567890" }],
      extractionMethod: "native_pdf_text",
      schemaVersion: "i20-v1",
    });

    expect(result.success).toBe(true);
  });

  it("rejects invalid evidence and date shapes", () => {
    expect(i20DateValueSchema.safeParse({ raw: "14 July", iso: "not-a-date" }).success).toBe(false);
    expect(i20AmountValueSchema.safeParse({ raw: "$40,000", value: -1, currency: "USD" }).success).toBe(false);
  });

  it("bounds evidence snippets", () => {
    expect(isSafeEvidenceSnippet("SEVIS ID: N1234567890")).toBe(true);
    expect(isSafeEvidenceSnippet("x".repeat(501))).toBe(false);
  });
});
