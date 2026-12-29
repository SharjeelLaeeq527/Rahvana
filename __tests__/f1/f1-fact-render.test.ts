/**
 * Renders the F-1 Chapter 3 fact cards, location cards and official references through the
 * shared GuideStepRenderer, so draft and verification labels are checked as rendered output.
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import f1 from "@/data/visa-category/f-1.json";
import { GuideStepRenderer } from "@/app/components/journey-engine/components/GuideStepRenderer";
import { countDraftItems } from "@/app/components/journey-engine/components/GuideFactBlocks";

type GuideStep = { step_key: string; step_name: string; step_description: string; guide_data?: unknown };
const steps = (f1 as unknown as { chapters: Array<{ chapter_key: string; steps: GuideStep[] }> }).chapters.find((c) => c.chapter_key === "chapter_3")!.steps;
const guideStep = (key: string) => steps.find((s) => s.step_key === key)!;

function render(key: string) {
  const s = guideStep(key);
  return renderToStaticMarkup(
    React.createElement(GuideStepRenderer, {
      guideData: s.guide_data as never,
      stepName: s.step_name,
      stepDescription: s.step_description,
    })
  );
}

describe("F-1 Chapter 3 fact blocks render", () => {
  it("shows the draft notice and the MRV fee as a draft card on the booking step", () => {
    const html = render("step_3_f1_booking");
    expect(html).toContain("Draft information.");
    expect(html).toContain("Visa application (MRV) fee");
    expect(html).toContain("US$185");
    expect(html).toContain("Official references");
    expect(html).toContain("Not yet checked against an official source");
  });

  it("renders Islamabad and Karachi location cards on the interview day step", () => {
    const html = render("step_3_f1_interview_day");
    expect(html).toContain("U.S. Embassy, Islamabad");
    expect(html).toContain("U.S. Consulate General, Karachi");
    expect(html).toContain("Phones and electronics");
    expect(html).toContain("Originals and copies");
  });

  it("renders the courier fee as not hardcoded on the passport return step", () => {
    const html = render("step_3_f1_passport_return");
    expect(html).toContain("Courier or delivery fee");
    expect(html).toContain("Not hardcoded");
  });

  it("does not show a Verified pill on any F-1 Chapter 3 item (none are verified yet)", () => {
    for (const key of ["step_3_f1_booking", "step_3_f1_interview_day", "step_3_f1_passport_return"]) {
      expect(render(key)).not.toMatch(/>Verified</);
    }
  });

  it("counts draft items for the notice", () => {
    expect(countDraftItems(guideStep("step_3_f1_booking").guide_data)).toBe(5 + 4);
    expect(countDraftItems(undefined)).toBe(0);
  });

  it("leaves guides without fact blocks unchanged", () => {
    const html = render("step_3_f1_polio");
    expect(html).not.toContain("Draft information.");
    expect(html).toContain("Polio Vaccination for Departure from Pakistan");
  });
});
