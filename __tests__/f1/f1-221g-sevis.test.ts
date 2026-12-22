/**
 * F-1 221(g) next steps and the SEVIS fee window warning.
 *
 * The 221(g) guides are conditional steps in f-1.json. They are checked through the real
 * getActiveStepsForStage helper so the visible_when rules are exercised, not re-implemented.
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import f1 from "@/data/visa-category/f-1.json";
import { getActiveStepsForStage } from "@/app/components/journey-engine/journeyHelpers";
import { SevisFeeWindowNotice } from "@/app/components/journey-engine/components/GuideFactBlocks";
import { GuideStepRenderer } from "@/app/components/journey-engine/components/GuideStepRenderer";

type Step = { step_key: string; step_name: string; step_description: string; guide_data?: unknown; dependencies?: string[] };
const chapter = (f1 as unknown as { chapters: Array<Record<string, unknown>> }).chapters.find((c) => c.chapter_key === "chapter_3")!;
const allSteps = (chapter as unknown as { steps: Step[] }).steps;
const keysFor = (metadata: Record<string, unknown>) =>
  getActiveStepsForStage(f1 as never, (f1 as unknown as { chapters: Array<{ chapter_key: string }> }).chapters.findIndex((c) => c.chapter_key === "chapter_3"), metadata).map((s: { step_key: string }) => s.step_key);

const CORE = ["step_3_f1_booking", "step_3_f1_documents", "step_3_f1_interview_prep", "step_3_f1_interview_day", "step_3_f1_outcome"];
const TAIL = ["step_3_f1_passport_return", "step_3_f1_polio", "step_3_f1_flight_prep"];

describe("F-1 221(g) next steps (visibility)", () => {
  it("shows neither 221(g) guide before a 221(g) outcome", () => {
    expect(keysFor({})).toEqual([...CORE, ...TAIL]);
    expect(keysFor({ interviewOutcome: "approved" })).not.toContain("step_3_f1_221g_docs");
  });

  it("shows the documents guide for a 221(g) with documents requested", () => {
    const keys = keysFor({ interviewOutcome: "221g", outcome221gSubtype: "docs_requested" });
    expect(keys).toContain("step_3_f1_221g_docs");
    expect(keys).not.toContain("step_3_f1_221g_review");
  });

  it("shows the review guide for further review, and both guides for 'both'", () => {
    const review = keysFor({ interviewOutcome: "221g", outcome221gSubtype: "further_review" });
    expect(review).toContain("step_3_f1_221g_review");
    expect(review).not.toContain("step_3_f1_221g_docs");

    const both = keysFor({ interviewOutcome: "221g", outcome221gSubtype: "both" });
    expect(both).toEqual(expect.arrayContaining(["step_3_f1_221g_docs", "step_3_f1_221g_review"]));
  });

  it("keeps the passport step after the outcome, not after a hidden 221(g) step", () => {
    const passport = allSteps.find((s) => s.step_key === "step_3_f1_passport_return")!;
    expect(passport.dependencies).toEqual(["step_3_f1_outcome"]);
  });

  it("offers the 221(g) follow-up options that the guides are keyed on", () => {
    const outcome = allSteps.find((s) => s.step_key === "step_3_f1_outcome")! as unknown as {
      tool_data: { followup_221g: { options: Array<{ id: string }> } };
    };
    const ids = outcome.tool_data.followup_221g.options.map((o) => o.id);
    expect(ids).toEqual(["docs_requested", "further_review", "both", "not_sure_subtype"]);
  });

  it("states the unverified refusal claim as a question for the DSO, not a fact", () => {
    const outcome = JSON.stringify(allSteps.find((s) => s.step_key === "step_3_f1_outcome"));
    expect(outcome).not.toMatch(/generally not paid again/);
    expect(outcome).toMatch(/not yet confirmed/);
  });

  it("keeps step numbers sequential after the new steps", () => {
    const numbers = (chapter as unknown as { steps: Array<{ step_number: number }> }).steps.map((s) => s.step_number);
    expect(numbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
});

describe("F-1 SEVIS fee window notice", () => {
  const today = new Date("2027-01-10T12:00:00Z");

  it("renders nothing when no fee date is recorded", () => {
    expect(renderToStaticMarkup(React.createElement(SevisFeeWindowNotice, { paidOn: undefined, today }))).toBe("");
  });

  it("shows a neutral window for a fee paid long ago", () => {
    const html = renderToStaticMarkup(React.createElement(SevisFeeWindowNotice, { paidOn: "2026-06-01", today }));
    expect(html).toContain("SEVIS fee window");
    expect(html).toContain("2027-06-01");
    expect(html).not.toContain("bg-warning-soft");
  });

  it("warns when the window ends within 30 days", () => {
    const html = renderToStaticMarkup(React.createElement(SevisFeeWindowNotice, { paidOn: "2026-02-01", today: new Date("2027-01-20T12:00:00Z") }));
    expect(html).toContain("bg-warning-soft");
    expect(html).toContain("in 12 days");
  });

  it("shows an expired state past the window", () => {
    const html = renderToStaticMarkup(React.createElement(SevisFeeWindowNotice, { paidOn: "2025-01-01", today }));
    expect(html).toContain("ended on 2026-01-01");
  });

  it("says the 365-day window is not yet verified", () => {
    const html = renderToStaticMarkup(React.createElement(SevisFeeWindowNotice, { paidOn: "2026-06-01", today }));
    expect(html).toContain("not yet verified");
  });

  it("appears on the booking guide only when the metadata key is set", () => {
    const booking = allSteps.find((s) => s.step_key === "step_3_f1_booking")!;
    const base = { guideData: booking.guide_data as never, stepName: booking.step_name, stepDescription: booking.step_description };
    const without = renderToStaticMarkup(React.createElement(GuideStepRenderer, { ...base, state: { metadata: {} } }));
    expect(without).not.toContain("SEVIS fee window");
    const withDate = renderToStaticMarkup(
      React.createElement(GuideStepRenderer, { ...base, state: { metadata: { sevisFeePaidOn: "2026-12-01" } } })
    );
    expect(withDate).toContain("SEVIS fee window");
  });
});
