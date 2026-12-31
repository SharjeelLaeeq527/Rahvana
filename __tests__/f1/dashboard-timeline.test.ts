/** F-1 start date timeline on the dashboard: facts, Case tracking, alert, step gate. */

import React from "react";
import fs from "fs";
import path from "path";
import { renderToStaticMarkup } from "react-dom/server";
import { TrackingTicket } from "@/app/components/journey-dashboard/desktop/TrackingTicket";
import { buildAlerts } from "@/lib/journey/dashboard/buildDashboardModel";
import {
  buildF1Tracking,
  f1TimelineAlert,
  readF1JourneyFacts,
  stepNeedsF1StartDate,
  type F1JourneyFacts,
} from "@/lib/journey/f1/dashboardTimeline";
import { questResultFromOutcomes } from "@/lib/journey/questScreens";
import { f1StartDateTimeline, type F1TimelineInput } from "@/lib/journey/f1/startDateTimeline";
import { f1TimelineMessage } from "@/lib/journey/f1/startDateTimelineCopy";

const today = new Date("2027-01-10T12:00:00Z");
const t = (programStartDate: string | null, extra: Partial<F1TimelineInput> = {}) =>
  f1StartDateTimeline({ programStartDate, today, ...extra });
const f1 = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/visa-category/f-1.json"), "utf8"));

describe("readF1JourneyFacts", () => {
  it("knows the interview is booked once the booking step is done", () => {
    expect(readF1JourneyFacts(f1, { completedSteps: new Set() }).interviewBooked).toBe(false);
    expect(readF1JourneyFacts(f1, { completedSteps: new Set(["step_3_f1_booking"]) }).interviewBooked).toBe(true);
  });

  it("maps every outcome the F-1 outcome tool can save", () => {
    const outcome = (interviewOutcome: string) => readF1JourneyFacts(f1, { metadata: { interviewOutcome } }).visaOutcome;
    expect(outcome("approved")).toBe("approved");
    expect(outcome("221g")).toBe("administrative_processing");
    expect(outcome("refused")).toBe("refused");
    expect(outcome("other")).toBeNull();
    const steps = f1.chapters.flatMap((c: { steps: unknown[] }) => c.steps);
    const tool = steps.find((s: { tool_data?: { type?: string } }) => s.tool_data?.type === "interview_outcome");
    for (const o of tool.tool_data.outcomes) expect(outcome(o.id)).not.toBeNull();
  });
});

const facts = (extra: Partial<F1JourneyFacts> = {}): F1JourneyFacts => ({
  visaOutcome: null,
  interviewDate: null,
  interviewBooked: false,
  ...extra,
});

describe("case tracking stages", () => {
  it("shows the start date and booking dates, and no petition or NVC stages", () => {
    const tr = buildF1Tracking(t("2027-08-20"), facts(), "ready");
    expect(tr.stages.map((s) => s.key)).toEqual(["i20", "interview", "result"]);
    expect(tr.currentIndex).toBe(0);
    expect(tr.stages[0]).toMatchObject({ title: "Program start date", statusText: "On track" });
    expect(tr.stages[0].date).toEqual(new Date(2027, 7, 20));
    expect(tr.stages[0].facts.map((f) => f.label)).toContain("Latest estimated booking date");
    expect(tr.stages[0].note).toContain("not official deadlines");
    expect(tr.stages[0].facts).toContainEqual({ label: "Recommended to book by", value: "Apr 16, 2027" });
  });

  it("only points to the step when the date is missing or cannot load", () => {
    expect(buildF1Tracking(t(null), facts(), "ready").stages[0].note).toContain("I-20 step");
    expect(buildF1Tracking(t(null), facts(), "error").stages[0].note).toContain("could not load");
  });

  it("moves on once booked or decided, still showing the start date, and stops asking to book", () => {
    for (const [extra, index] of [
      [{ interviewBooked: true }, 1],
      [{ visaOutcome: "approved" }, 2],
      [{ visaOutcome: "refused" }, 2],
      [{ visaOutcome: "administrative_processing" }, 2],
    ] as [Partial<F1JourneyFacts>, number][]) {
      const tr = buildF1Tracking(t("2027-08-20", extra), facts(extra), "ready");
      expect(tr.currentIndex).toBe(index);
      expect(tr.stages[index].facts).toContainEqual({ label: "Program starts", value: "Aug 20, 2027" });
      expect(JSON.stringify(tr)).not.toContain("Recommended to book by");
    }
    expect(f1TimelineAlert(t("2027-02-01", { interviewBooked: true }), null, f1)).toBeNull();
  });

  it("still judges a booked interview when its date is known", () => {
    expect(t("2027-08-20", { interviewBooked: true, interviewDate: "2027-08-05" }).status).toBe("start_date_at_risk");
  });

  it("is plain ASCII", () => {
    const all = [t(null), t("2027-08-20"), t("2027-04-10"), t("2027-02-01"), t("2027-01-01"), t("2029-01-01"), t("2027-08-20", { interviewBooked: true })]
      .map((x) => JSON.stringify(buildF1Tracking(x, facts(), "ready")) + f1TimelineMessage(x, null))
      .join(" ");
    expect(all).toMatch(/^[\x20-\x7e]*$/);
  });
});

describe("start date gate", () => {
  it("holds the I-20 step and the booking step, and nothing else", () => {
    const keys: string[] = f1.chapters.flatMap((c: { steps: { step_key: string }[] }) => c.steps.map((s) => s.step_key));
    expect(keys.filter((k) => stepNeedsF1StartDate(f1, k))).toEqual(["step_2_2", "step_3_f1_booking"]);
    const ir1 = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/visa-category/ir-1.json"), "utf8"));
    expect(stepNeedsF1StartDate(ir1, "step_2_2")).toBe(false);
    expect(stepNeedsF1StartDate(null, "step_2_2")).toBe(false);
  });
});

describe("dashboard alert", () => {
  it("raises a check when tight and a blocking alert when at risk, never when on track", () => {
    expect(f1TimelineAlert(t("2027-08-20"), null, f1)).toBeNull();
    const tight = f1TimelineAlert(t("2027-04-10"), null, f1)!;
    const risk = f1TimelineAlert(t("2027-02-01"), null, f1)!;
    const [a, b] = buildAlerts([tight, risk], []);
    expect(a).toMatchObject({ level: "check", where: "I-20 start date" });
    expect(b).toMatchObject({ level: "blocking" });
    expect(f1.chapters[a.chapterIndex].steps[a.stepIndex].step_key).toBe("step_2_2");
    // Dismissing the "tight" warning must not hide the later "at risk" one.
    expect(buildAlerts([risk], [a.id])).toHaveLength(1);
  });
});

describe("F-1 eligibility quest results", () => {
  const quests = f1.chapters[0].steps[0].quest_data.quests;
  const screens = (id: string) => quests.find((q: { id: string }) => q.id === id).screens;
  it("gives a real result although the quests have no result_logic", () => {
    expect(questResultFromOutcomes(screens("program"), { program_level: "academic" }).state).toBe("pass");
    expect(questResultFromOutcomes(screens("program"), { program_level: "vocational" })).toMatchObject({
      state: "stop",
      body: "A vocational program may require M-1 status, not F-1.",
    });
    expect(questResultFromOutcomes(screens("funding"), { funding_source: "later_years" }).state).toBe("caution");
    expect(questResultFromOutcomes(screens("history"), { prior_issues: "yes" }).state).toBe("review");
  });
});

describe("TrackingTicket", () => {
  const ticket = (start: string | null) =>
    renderToStaticMarkup(
      React.createElement(TrackingTicket, {
        tracking: buildF1Tracking(t(start), facts(), "ready"),
        today,
        uscis: { checking: false, error: null, locked: false, check: () => {} } as never,
        onApTracker: () => {},
      })
    );
  it("renders the start date with days left, display only", () => {
    const html = ticket("2027-08-20");
    expect(html).toContain("Program start date");
    expect(html).toContain("in 222 days");
    expect(html).not.toMatch(/Add start date|View timeline|<input/);
    expect(html).not.toContain("NVC");
    expect(ticket(null)).toContain("I-20 step");
  });
});
