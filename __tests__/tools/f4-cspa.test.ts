import { calculateF4Cspa } from "@/lib/tools/cspa/f4Cspa";

describe("F-4 preference CSPA calculator (INA 203(h))", () => {
  const TODAY = "2026-12-01";

  it("subtracts I-130 pending time to project CSPA protected-until date while waiting", () => {
    // Child DOB 2006-06-01 -> turns 21 on 2027-06-01
    // I-130 pending 2012-01-01 to 2015-01-01 (~1096 days / 3 years) -> protected until ~2030-06-01
    const res = calculateF4Cspa(
      {
        dateOfBirth: "2006-06-01",
        maritalStatus: "never_married",
        priorityDate: "2012-01-01",
        i130ApprovalDate: "2015-01-01",
      },
      TODAY
    );

    expect(res.status).toBe("pending_dates");
    expect(res.pendingDays).toBe(1096);
    expect(res.effectiveAgeOutDate).toBe("2030-06-01");
  });

  it("protects a biologically 22-year-old child when CSPA age at availability is under 21 and sought within 1 year", () => {
    // Child DOB 2004-01-01 -> turns 21 on 2025-01-01
    // I-130 pending 3 years (2012-01-01 -> 2015-01-01)
    // Visa available 2026-06-01 (biological age 22y 5m; CSPA age ~19y 5m < 21)
    // Sought to acquire 2026-09-15 (within 1 year of 2026-06-01)
    const res = calculateF4Cspa(
      {
        dateOfBirth: "2004-01-01",
        maritalStatus: "never_married",
        priorityDate: "2012-01-01",
        i130ApprovalDate: "2015-01-01",
        visaAvailableDate: "2026-06-01",
        soughtToAcquireDate: "2026-09-15",
      },
      TODAY
    );

    expect(res.status).toBe("protected");
    expect(res.cspaAgeAtAvailability?.years).toBeLessThan(21);
    expect(res.soughtToAcquireDeadline).toBe("2027-06-01");
  });

  it("marks aged_out when CSPA age on visa availability date is 21 or older", () => {
    const res = calculateF4Cspa(
      {
        dateOfBirth: "2000-01-01",
        maritalStatus: "never_married",
        priorityDate: "2012-01-01",
        i130ApprovalDate: "2013-01-01", // 1 year pending
        visaAvailableDate: "2026-06-01", // biological 26y5m - 1y = 25y5m
      },
      TODAY
    );

    expect(res.status).toBe("aged_out");
    expect(res.cspaAgeAtAvailability?.years).toBeGreaterThanOrEqual(21);
  });

  it("flags missed 1-year sought-to-acquire deadline as needs_review", () => {
    const res = calculateF4Cspa(
      {
        dateOfBirth: "2004-01-01",
        maritalStatus: "never_married",
        priorityDate: "2012-01-01",
        i130ApprovalDate: "2015-01-01",
        visaAvailableDate: "2025-05-01",
        soughtToAcquireDate: "2026-06-15", // > 1 year after 2025-05-01
      },
      TODAY
    );

    expect(res.status).toBe("needs_review");
    expect(res.checks.some((c) => c.id === "sought_late")).toBe(true);
  });

  it("immediately disqualifies a married derivative child", () => {
    const res = calculateF4Cspa(
      {
        dateOfBirth: "2010-01-01",
        maritalStatus: "married",
        priorityDate: "2015-01-01",
        i130ApprovalDate: "2018-01-01",
      },
      TODAY
    );

    expect(res.status).toBe("not_a_child");
  });

  it("rejects approval date earlier than priority date", () => {
    const res = calculateF4Cspa(
      {
        dateOfBirth: "2010-01-01",
        maritalStatus: "never_married",
        priorityDate: "2018-01-01",
        i130ApprovalDate: "2017-01-01",
      },
      TODAY
    );

    expect(res.status).toBe("invalid");
  });
});
