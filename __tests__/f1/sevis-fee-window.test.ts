/**
 * SEVIS fee window (docs/rahvana-f1-implementation.md, Chapter 3 booking logic).
 */

import {
  F1_SEVIS_FEE_VALID_DAYS,
  F1_SEVIS_FEE_WARN_DAYS,
  sevisFeeWindow,
} from "@/lib/journey/f1/sevisFeeWindow";

const day = (iso: string) => new Date(`${iso}T12:00:00Z`);

describe("sevisFeeWindow", () => {
  it("uses a 365-day validity from the doc", () => {
    expect(F1_SEVIS_FEE_VALID_DAYS).toBe(365);
  });

  it("reports not_paid when no payment date is recorded", () => {
    expect(sevisFeeWindow(null, day("2026-12-21"))).toEqual({
      status: "not_paid",
      expiresOn: null,
      daysLeft: null,
    });
    expect(sevisFeeWindow(undefined, day("2026-12-21")).status).toBe("not_paid");
    expect(sevisFeeWindow("", day("2026-12-21")).status).toBe("not_paid");
  });

  it("rejects unreadable and impossible dates as not_paid", () => {
    expect(sevisFeeWindow("21/12/2026", day("2026-12-21")).status).toBe("not_paid");
    expect(sevisFeeWindow("2026-02-31", day("2026-12-21")).status).toBe("not_paid");
    expect(sevisFeeWindow(new Date("nope"), day("2026-12-21")).status).toBe("not_paid");
  });

  it("computes the expiry date as payment date plus 365 days", () => {
    // 2026 is not a leap year: 2026-01-01 + 365 days = 2027-01-01.
    const w = sevisFeeWindow("2026-01-01", day("2026-01-02"));
    expect(w.expiresOn).toBe("2027-01-01");
  });

  it("is valid well before the warning threshold", () => {
    const w = sevisFeeWindow("2026-12-21", day("2026-12-21"));
    expect(w.status).toBe("valid");
    expect(w.daysLeft).toBe(365);
  });

  it("warns on the threshold day and inside it", () => {
    // Exactly WARN days left is still "expiring" (inclusive boundary).
    const paid = "2026-01-01";
    const expires = new Date(Date.UTC(2027, 0, 1));
    const warnDay = new Date(expires.getTime() - F1_SEVIS_FEE_WARN_DAYS * 86400000);
    expect(sevisFeeWindow(paid, warnDay).status).toBe("expiring");
    expect(sevisFeeWindow(paid, warnDay).daysLeft).toBe(F1_SEVIS_FEE_WARN_DAYS);

    const dayBefore = new Date(warnDay.getTime() - 86400000);
    expect(sevisFeeWindow(paid, dayBefore).status).toBe("valid");
  });

  it("is still expiring on the expiry day itself, and expired the day after", () => {
    expect(sevisFeeWindow("2026-01-01", day("2027-01-01"))).toMatchObject({
      status: "expiring",
      daysLeft: 0,
    });
    expect(sevisFeeWindow("2026-01-01", day("2027-01-02"))).toMatchObject({
      status: "expired",
      daysLeft: -1,
    });
  });

  it("uses the UTC calendar day, so a late-evening Date does not shift the result", () => {
    const late = new Date("2026-01-01T23:30:00Z");
    expect(sevisFeeWindow(late, day("2026-01-01")).expiresOn).toBe("2027-01-01");
  });
});
