import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useFreePreview } from "@/app/components/forms/auto-visaform-filling/useFreePreview";
import type { Field } from "@/lib/formConfig/types";

const fields: Field[] = [
  { key: "q1", pdfKey: "q1", label: "Q1", type: "text", section: "Part 1" },
  { key: "q2", pdfKey: "q2", label: "Q2", type: "text", section: "Part 1" },
  { key: "q3", pdfKey: "q3", label: "Q3", type: "text", section: "Part 2" },
];

function evalHook(canUseSmartFormFiller: boolean) {
  let result!: ReturnType<typeof useFreePreview>;
  function Harness() {
    result = useFreePreview({
      canUseSmartFormFiller,
      formFields: fields,
      formData: { q1: "a" },
      untilKey: "q2",
    });
    return null;
  }
  renderToStaticMarkup(React.createElement(Harness));
  return result;
}

describe("useFreePreview", () => {
  it("blocks anchor/step jumps during free preview", () => {
    const result = evalHook(false);

    expect(result.isFreePreview).toBe(true);
    expect(result.atOrPastAnchor("q2")).toBe(true);
    expect(result.pastAnchor("q3")).toBe(true);
    expect(result.stepPastAnchor(1)).toBe(true);
  });

  it("allows all questions and sections once the form is unlocked", () => {
    const result = evalHook(true);

    expect(result.isFreePreview).toBe(false);
    expect(result.hasReachedLimit).toBe(false);
    expect(result.atOrPastAnchor("q2")).toBe(false);
    expect(result.pastAnchor("q3")).toBe(false);
    expect(result.stepPastAnchor(1)).toBe(false);
  });
});
