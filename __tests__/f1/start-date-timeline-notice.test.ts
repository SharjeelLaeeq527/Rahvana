/**
 * F-1 start date timeline notice on the booking step.
 */

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import fs from "fs";
import path from "path";
import {
  F1StartDateTimelineNotice,
  F1StartDateTimelineView,
} from "@/app/components/journey-engine/components/F1StartDateTimelineNotice";

const today = new Date("2027-01-10T12:00:00Z");
const view = (props: Partial<React.ComponentProps<typeof F1StartDateTimelineView>>) =>
  renderToStaticMarkup(
    React.createElement(F1StartDateTimelineView, {
      loadState: "ready",
      details: null,
      canSave: true,
      today,
      ...props,
    })
  );
const details = (programStartDate: string | null, extra: Record<string, unknown> = {}) => ({
  programStartDate,
  interviewDate: null,
  visaOutcome: null,
  ...extra,
});

describe("F1StartDateTimelineView", () => {
  it("asks for the date with a form when no start date is saved, without crashing", () => {
    const html = view({ details: null });
    expect(html).toContain("Add your I-20 program start date");
    expect(html).toContain('type="date"');
    expect(html).toContain("Save date");
    const html2 = view({ details: details(null) });
    expect(html2).toContain('type="date"');
  });

  it("says the date will not be saved when the journey has no saved row", () => {
    const html = view({ details: null, canSave: false });
    expect(html).toContain("Show my timeline");
    expect(html).toContain("not saved yet");
  });

  it("shows the safe and last possible booking dates when on track", () => {
    const html = view({ details: details("2027-08-20") });
    expect(html).toContain("On track");
    expect(html).toContain("Apr 16, 2027"); // safe booking (45-day default wait)
    expect(html).toContain("Jun 15, 2027"); // last possible booking
    expect(html).toContain("Jul 21, 2027"); // earliest entry
    expect(html).toContain("Change program start date");
    expect(html).not.toContain('type="date"');
  });

  it("describes the 221(g) buffer as a safety margin, not a processing time", () => {
    const html = view({ details: details("2027-08-20") });
    expect(html).toContain("not a processing time");
    expect(html).toContain("travel.state.gov");
  });

  it("shows start date at risk when there is not enough time left", () => {
    const html = view({ details: details("2027-02-01") });
    expect(html).toContain("Start date at risk");
    expect(html).toContain("DSO");
  });

  it("uses the saved interview date when there is one", () => {
    const html = view({ details: details("2027-08-20", { interviewDate: "2027-08-05" }) });
    expect(html).toContain("Start date at risk");
    expect(html).toContain("Aug 5, 2027");
  });

  it("shows loading and a retry on load errors", () => {
    expect(view({ loadState: "loading" })).toContain("Loading");
    expect(view({ loadState: "error", onRetry: () => {} })).toContain("Try again");
  });

  it("keeps user-facing copy plain ASCII", () => {
    const html = view({ details: details("2027-08-20") }) + view({ details: details("2027-02-01") });
    expect(html).not.toMatch(/[\u2013\u2014\u2018\u2019\u201c\u201d\u2026]/);
  });
});

describe("F1StartDateTimelineNotice gating", () => {
  it("renders nothing outside an F-1 journey", () => {
    // No JourneyEnvironmentProvider = not inside a journey (data key null).
    expect(renderToStaticMarkup(React.createElement(F1StartDateTimelineNotice, { journeyId: null }))).toBe("");
  });

  it("is configured only on the F-1 I-20 and booking steps", () => {
    const dir = path.join(process.cwd(), "data", "visa-category");
    const hits: string[] = [];
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
      const json = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
      for (const chapter of json.chapters ?? []) {
        for (const step of chapter.steps ?? []) {
          if (step.guide_data?.f1_start_date_timeline || step.guide_data?.f1_program_start_date) hits.push(`${file}:${step.step_key}`);
        }
      }
    }
    expect(hits).toEqual(["f-1.json:step_2_2", "f-1.json:step_3_f1_booking"]);
  });
});
