/**
 * Verification metadata for F-1 Chapter 3 facts. Every fee, location and policy item must
 * say whether it was checked against an official source. Only items read directly from an
 * official page may be "verified".
 */
import f1 from "@/data/visa-category/f-1.json";

type Status = "verified" | "draft";
interface FactLike {
  id?: string;
  label?: string;
  name?: string;
  url?: string;
  status: Status;
  source_url?: string | null;
  last_verified_at?: string | null;
}
interface StepLike {
  step_key: string;
  guide_data?: {
    fact_cards?: FactLike[];
    location_cards?: FactLike[];
    official_references?: FactLike[];
  };
}

const steps = (f1 as unknown as { chapters: Array<{ chapter_key: string; steps: StepLike[] }> }).chapters.find((c) => c.chapter_key === "chapter_3")!.steps;
const allFacts = steps.flatMap((s) => {
  const g = s.guide_data ?? {};
  return [
    ...(g.fact_cards ?? []).map((f) => ({ step: s.step_key, kind: "fact", item: f })),
    ...(g.location_cards ?? []).map((f) => ({ step: s.step_key, kind: "location", item: f })),
    ...(g.official_references ?? []).map((f) => ({ step: s.step_key, kind: "reference", item: f })),
  ];
});

describe("F-1 Chapter 3 verification metadata", () => {
  it("has fact, location and reference items on the booking, interview day and passport steps", () => {
    const withFacts = new Set(allFacts.map((f) => f.step));
    expect(withFacts).toEqual(
      new Set([
        "step_3_f1_booking",
        "step_3_f1_interview_day",
        "step_3_f1_221g_docs",
        "step_3_f1_221g_review",
        "step_3_f1_passport_return",
      ])
    );
  });

  it("gives every item a valid status", () => {
    for (const f of allFacts) {
      expect(["verified", "draft"]).toContain(f.item.status);
    }
  });

  it("only marks an item verified when it has a source URL and a verification date", () => {
    for (const f of allFacts.filter((x) => x.item.status === "verified")) {
      expect(f.item.source_url ?? f.item.url).toBeTruthy();
      expect(f.item.last_verified_at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("keeps draft items without a verification date", () => {
    for (const f of allFacts.filter((x) => x.item.status === "draft")) {
      expect(f.item.last_verified_at ?? null).toBeNull();
    }
  });

  it("does not present unread official pages as verified", () => {
    // Only the polio page was read directly. Everything else is a draft until an official source is read.
    const verified = allFacts.filter((x) => x.item.status === "verified");
    expect(verified).toHaveLength(0);
  });

  it("keeps the visa application fee as a draft amount and never as a confirmed fact", () => {
    const mrv = allFacts.find((x) => x.item.label === "Visa application (MRV) fee");
    expect(mrv?.item.status).toBe("draft");
  });

  it("does not hardcode the Visa Integrity Fee amount", () => {
    const vif = allFacts.find((x) => x.item.label === "Visa Integrity Fee");
    expect(vif).toBeDefined();
    expect(JSON.stringify(vif!.item)).not.toMatch(/\$250|250/);
  });

  it("covers Islamabad and Karachi with separate location cards", () => {
    const interviewDay = steps.find((s) => s.step_key === "step_3_f1_interview_day")!;
    const names = (interviewDay.guide_data?.location_cards ?? []).map((l) => l.name ?? "");
    expect(names.some((n) => /Islamabad/.test(n))).toBe(true);
    expect(names.some((n) => /Karachi/.test(n))).toBe(true);
  });

  it("does not apply Karachi arrival rules to Islamabad", () => {
    const interviewDay = steps.find((s) => s.step_key === "step_3_f1_interview_day")!;
    const islamabad = (interviewDay.guide_data as unknown as {
      location_cards: Array<{ name: string; points: string[] }>;
    }).location_cards.find((l) => /Islamabad/.test(l.name))!;
    expect(JSON.stringify(islamabad)).not.toMatch(/Karachi/);
  });

  it("keeps Chapter 3 plain ASCII (Chapter 2 has intentional Urdu text)", () => {
    const text = JSON.stringify((f1 as unknown as { chapters: Array<{ chapter_key: string }> }).chapters.filter((c) => c.chapter_key === "chapter_3"));
    expect(/[^\x00-\x7F]/.test(text)).toBe(false);
  });
});
