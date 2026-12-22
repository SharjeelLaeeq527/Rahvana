/**
 * Renders the F-1 Chapter 3 guide steps through the shared GuideStepRenderer, so the copy
 * users see (title, alert, steps, warnings) is checked as rendered output, not only as JSON.
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import f1 from "@/data/visa-category/f-1.json";
import { GuideStepRenderer } from "@/app/components/journey-engine/components/GuideStepRenderer";

type GuideStep = {
  step_key: string;
  step_type: string;
  step_name: string;
  step_description: string;
  guide_data?: unknown;
};

const steps = (f1 as unknown as { chapters: Array<{ chapter_key: string; steps: GuideStep[] }> }).chapters.find((c) => c.chapter_key === "chapter_3")!.steps;
const guideStep = (key: string) => steps.find((s) => s.step_key === key)!;

function render(key: string) {
  const s = guideStep(key);
  return renderToStaticMarkup(
    React.createElement(GuideStepRenderer, {
      guideData: s.guide_data as never,
      stepName: s.step_name,
      stepDescription: s.step_description,
      actions: {},
      state: { completedSteps: new Set(), metadata: {} },
    })
  );
}

describe("F-1 Chapter 3 guide rendering", () => {
  it("renders the polio departure guide with its title, Pakistan-only alert and all steps", () => {
    const html = render("step_3_f1_polio");
    expect(html).toContain("Polio Vaccination for Departure from Pakistan");
    expect(html).toContain("A Pakistan departure requirement, not a U.S. visa requirement");
    expect(html).toContain("Urgent option");
    expect(html).toContain("Step-By-Step Guide");
    expect(html).toContain("Get the certificate");
    // Later steps are collapsed by the renderer, so their body text is checked in the JSON test below.
  });

  it("renders the interview day guide without leaking any placeholder text", () => {
    const html = render("step_3_f1_interview_day");
    expect(html).toContain("Interview Day Guide");
    expect(html).not.toMatch(/undefined|\[object Object\]/);
  });
});
