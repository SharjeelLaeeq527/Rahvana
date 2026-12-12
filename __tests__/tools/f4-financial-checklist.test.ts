import f4Journey from "@/data/visa-category/f-4.json";
import { getFinancialDocs } from "@/app/components/journey-engine/components/FinancialChecklistTool";

type Doc = { id: string; title: string };
type ToolData = { type?: string; scenarios: Record<string, unknown> };
type Journey = { chapters: { steps: { tool_data?: ToolData }[] }[] };

function f4FinancialTool(): ToolData {
  for (const chapter of (f4Journey as unknown as Journey).chapters) {
    for (const step of chapter.steps) {
      if (step.tool_data?.type === "financial_checklist") return step.tool_data;
    }
  }
  throw new Error("F-4 financial_checklist step not found");
}

const allDocs = (docs: { required: Doc[]; conditional: Doc[]; recommended: Doc[] }) => [
  ...docs.required,
  ...docs.conditional,
  ...docs.recommended,
];

describe("F-4 financial checklist scenarios", () => {
  const tool = f4FinancialTool();

  it("does not force Form I-864EZ into the petitioner-only scenario", () => {
    // F-4 derivatives (spouse / children) rule out I-864EZ; the JSON says "I-864".
    const docs = getFinancialDocs("pet-only", tool);
    expect(allDocs(docs).some((d) => /I-864EZ/i.test(d.title))).toBe(false);
    expect(docs.required.some((d: Doc) => d.title === "Form I-864, Petitioner")).toBe(true);
  });

  it("builds a checklist for the petitioner plus two joint sponsors", () => {
    expect(tool.scenarios["pet-js2"]).toBeDefined();
    const titles = getFinancialDocs("pet-js2", tool).required.map((d: Doc) => d.title);
    expect(titles).toEqual(
      expect.arrayContaining([
        "Form I-864, Petitioner",
        "Form I-864, Joint Sponsor 1",
        "Form I-864, Joint Sponsor 2",
      ])
    );
    expect(titles.some((t: string) => /I-864EZ/i.test(t))).toBe(false);
  });
});
