/**
 * F-1 start date timeline (docs/rahvana-f1-implementation.md, Chapter 3 timelineEstimator).
 * Program start used throughout: 2027-08-20 (fall intake).
 */

import {
  F1_TIMELINE_DEFAULTS,
  f1StartDateTimeline,
  resolveF1TimelineConfig,
} from "@/lib/journey/f1/startDateTimeline";

const day = (iso: string) => new Date(`${iso}T12:00:00Z`);
const START = "2027-08-20";
const DAY = 24 * 60 * 60 * 1000;
const diff = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);

describe("f1StartDateTimeline: rules and defaults", () => {
  it("uses the official 365-day issuance and 30-day entry windows", () => {
    expect(F1_TIMELINE_DEFAULTS.issuanceWindowDays).toBe(365);
    expect(F1_TIMELINE_DEFAULTS.entryWindowDays).toBe(30);
    expect(F1_TIMELINE_DEFAULTS.adminProcessingRiskBufferDays).toBe(60);
  });

  it("back-plans every date from the program start date", () => {
    const t = f1StartDateTimeline({ programStartDate: START, appointmentWaitDays: 45, today: day("2027-01-10") });
    expect(t.dates).toEqual({
      programStartDate: "2027-08-20",
      issuanceWindowOpens: "2026-08-20",
      earliestEntryDate: "2027-07-21",
      latestSafeInterviewDate: "2027-05-31", // P - (14 + 7 + 60)
      latestInterviewDate: "2027-07-30", // P - (14 + 7)
      latestSafeBookingDate: "2027-04-16", // safe interview - 45
      lastPossibleBookingDate: "2027-06-15", // interview - 45
    });
  });

  it("derives both booking dates the same way: interview date minus the appointment wait", () => {
    const t = f1StartDateTimeline({ programStartDate: START, appointmentWaitDays: 30, today: day("2027-01-10") });
    const d = t.dates!;
    expect(diff(d.latestSafeBookingDate, d.latestSafeInterviewDate)).toBe(30);
    expect(diff(d.lastPossibleBookingDate, d.latestInterviewDate)).toBe(30);
    // The only gap between the safe and the hard pair is the risk buffer.
    expect(diff(d.latestSafeInterviewDate, d.latestInterviewDate)).toBe(60);
    expect(diff(d.latestSafeBookingDate, d.lastPossibleBookingDate)).toBe(60);
  });

  it("treats the administrative processing buffer as configurable (0 = plan for no review)", () => {
    const t = f1StartDateTimeline({
      programStartDate: START,
      appointmentWaitDays: 30,
      config: { adminProcessingRiskBufferDays: 0 },
      today: day("2027-01-10"),
    });
    expect(t.dates!.latestSafeInterviewDate).toBe(t.dates!.latestInterviewDate);
    expect(t.dates!.latestSafeBookingDate).toBe(t.dates!.lastPossibleBookingDate);
  });

  it("ignores invalid config overrides", () => {
    const c = resolveF1TimelineConfig({ passportReturnDays: -3, travelPrepDays: Number.NaN, entryWindowDays: 10 });
    expect(c.passportReturnDays).toBe(14);
    expect(c.travelPrepDays).toBe(7);
    expect(c.entryWindowDays).toBe(10);
  });

  it("falls back to the default wait and says so", () => {
    const t = f1StartDateTimeline({ programStartDate: START, today: day("2027-01-10") });
    expect(t.appointmentWaitDays).toBe(F1_TIMELINE_DEFAULTS.defaultAppointmentWaitDays);
    expect(t.appointmentWaitSource).toBe("default");
    const p = f1StartDateTimeline({ programStartDate: START, appointmentWaitDays: 0, today: day("2027-01-10") });
    expect(p.appointmentWaitSource).toBe("provided");
    expect(p.appointmentWaitDays).toBe(0);
  });
});

describe("f1StartDateTimeline: status before booking", () => {
  const at = (today: string) =>
    f1StartDateTimeline({ programStartDate: START, appointmentWaitDays: 45, today: day(today) });

  it("no_start_date when the I-20 date is missing or unreadable", () => {
    expect(f1StartDateTimeline({ programStartDate: null }).status).toBe("no_start_date");
    expect(f1StartDateTimeline({ programStartDate: "2027-02-31" }).status).toBe("no_start_date");
    expect(f1StartDateTimeline({ programStartDate: null }).dates).toBeNull();
  });

  it("too_early when a slot booked today would land before the issuance window", () => {
    expect(at("2026-07-01").status).toBe("too_early"); // lands 2026-08-15, window opens 2026-08-20
    expect(at("2026-07-06").status).toBe("on_track"); // lands on 2026-08-20
  });

  it("on_track up to and including the latest safe booking date", () => {
    expect(at("2027-04-16").status).toBe("on_track");
    expect(at("2027-04-16").daysUntil!.latestSafeBooking).toBe(0);
  });

  it("tight after the safe date, up to the last possible booking date", () => {
    expect(at("2027-04-17").status).toBe("tight");
    expect(at("2027-06-15").status).toBe("tight");
  });

  it("start_date_at_risk once even the no-review plan no longer fits", () => {
    expect(at("2027-06-16").status).toBe("start_date_at_risk");
    expect(at("2027-08-19").status).toBe("start_date_at_risk");
  });

  it("start_date_passed on and after the program start date", () => {
    expect(at("2027-08-20").status).toBe("start_date_passed");
    expect(at("2027-08-20").daysUntil!.programStart).toBe(0);
  });
});

describe("f1StartDateTimeline: status with an interview date or outcome", () => {
  const withInterview = (interviewDate: string, today = "2027-03-01") =>
    f1StartDateTimeline({ programStartDate: START, interviewDate, appointmentWaitDays: 45, today: day(today) });

  it("judges the booked interview date, not today", () => {
    expect(withInterview("2026-08-19").status).toBe("too_early");
    expect(withInterview("2027-05-31").status).toBe("on_track");
    expect(withInterview("2027-06-01").status).toBe("tight");
    expect(withInterview("2027-07-30").status).toBe("tight");
    expect(withInterview("2027-07-31").status).toBe("start_date_at_risk");
    expect(withInterview("2027-05-31").basis).toBe("interview");
  });

  it("is never on_track while administrative processing is open", () => {
    const ap = (today: string) =>
      f1StartDateTimeline({ programStartDate: START, visaOutcome: "administrative_processing", today: day(today) });
    expect(ap("2027-04-01").status).toBe("tight");
    expect(ap("2027-07-30").status).toBe("tight");
    expect(ap("2027-07-31").status).toBe("start_date_at_risk");
  });

  it("an approved or refused visa overrides the date math", () => {
    expect(
      f1StartDateTimeline({ programStartDate: START, visaOutcome: "approved", today: day("2027-08-25") }).status
    ).toBe("visa_approved");
    expect(
      f1StartDateTimeline({ programStartDate: START, visaOutcome: "refused", today: day("2027-03-01") }).status
    ).toBe("refused");
  });
});
