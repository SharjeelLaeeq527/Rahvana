import {
  evaluateF4Bulletin,
  formatBulletinMonthDisplay,
  parseBulletinTokenToIso,
  resolveF4ChargeabilityArea,
  type VisaBulletinSnapshot,
} from "@/lib/visa-checker/f4Bulletin";

const SAMPLE_BULLETIN: VisaBulletinSnapshot = {
  month: "2026-12",
  finalActionDates: {
    family: {
      F4: {
        All: "22OCT12",
        China: "22OCT12",
        India: "15FEB07",
        Mexico: "22APR01",
        Philippines: "15MAY09",
      },
    },
  },
  datesForFiling: {
    family: {
      F4: {
        All: "01NOV12",
        China: "01NOV12",
        India: "15AUG07",
        Mexico: "30APR01",
        Philippines: "15NOV09",
      },
    },
  },
};

describe("f4Bulletin", () => {
  it("maps Pakistan and default countries to All Chargeability", () => {
    expect(resolveF4ChargeabilityArea("Pakistan")).toBe("All");
    expect(resolveF4ChargeabilityArea("")).toBe("All");
    expect(resolveF4ChargeabilityArea("India")).toBe("India");
    expect(resolveF4ChargeabilityArea("Philippines")).toBe("Philippines");
  });

  it("parses Visa Bulletin date tokens into ISO dates", () => {
    expect(parseBulletinTokenToIso("22OCT12")).toBe("2012-10-22");
    expect(parseBulletinTokenToIso("01NOV12")).toBe("2012-11-01");
    expect(parseBulletinTokenToIso("C")).toBeNull();
    expect(parseBulletinTokenToIso("U")).toBeNull();
  });

  it("formats bulletin month labels cleanly", () => {
    expect(formatBulletinMonthDisplay("2026-12")).toBe("December 2026");
  });

  it("reports waiting when priority date is later than both cutoffs", () => {
    const res = evaluateF4Bulletin({
      priorityDate: "2018-05-10",
      country: "Pakistan",
      bulletin: SAMPLE_BULLETIN,
    });

    expect(res.overallStatus).toBe("waiting");
    expect(res.datesForFiling.isCurrent).toBe(false);
    expect(res.finalAction.isCurrent).toBe(false);
    expect(res.finalAction.daysBehind).toBeGreaterThan(0);
  });

  it("reports filing_date_current when between Chart A and Chart B", () => {
    const res = evaluateF4Bulletin({
      priorityDate: "2012-10-28",
      country: "Pakistan",
      bulletin: SAMPLE_BULLETIN,
    });

    expect(res.overallStatus).toBe("filing_date_current");
    expect(res.datesForFiling.isCurrent).toBe(true);
    expect(res.finalAction.isCurrent).toBe(false);
  });

  it("reports final_action_current when earlier than the Final Action cutoff", () => {
    const res = evaluateF4Bulletin({
      priorityDate: "2012-10-21",
      country: "Pakistan",
      bulletin: SAMPLE_BULLETIN,
    });

    expect(res.overallStatus).toBe("final_action_current");
    expect(res.datesForFiling.isCurrent).toBe(true);
    expect(res.finalAction.isCurrent).toBe(true);
    expect(res.finalAction.daysBehind).toBe(0);
  });

  it("does not treat a priority date equal to the cutoff as current", () => {
    // Visa Bulletin: numbers go only to priority dates EARLIER than the listed date.
    const res = evaluateF4Bulletin({
      priorityDate: "2012-10-22",
      country: "Pakistan",
      bulletin: SAMPLE_BULLETIN,
    });

    expect(res.finalAction.isCurrent).toBe(false);
    expect(res.finalAction.daysBehind).toBe(0);
    expect(res.datesForFiling.isCurrent).toBe(true);
    expect(res.overallStatus).toBe("filing_date_current");
  });

  it("reports no_priority_date when priority date is omitted", () => {
    const res = evaluateF4Bulletin({
      priorityDate: null,
      country: "Pakistan",
      bulletin: SAMPLE_BULLETIN,
    });

    expect(res.overallStatus).toBe("no_priority_date");
    expect(res.finalAction.isoDate).toBe("2012-10-22");
    expect(res.datesForFiling.isoDate).toBe("2012-11-01");
  });
});
