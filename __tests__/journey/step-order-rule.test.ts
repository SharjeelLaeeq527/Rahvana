import {
  applicantProgressErrorMessage,
  findPendingPrerequisite,
  pendingPrerequisiteMessage,
} from "@/lib/journey/stepOrderRule";

const steps = [
  { step_key: "w1", step_name: "Priority Date" },
  { step_key: "w2", step_name: "Family" },
  { step_key: "a", step_name: "Access CEAC" },
  { step_key: "b", step_name: "Pay fees" },
  { step_key: "opt", step_name: "Joint sponsor", is_required: false },
  { step_key: "c", step_name: "Submit" },
];

describe("findPendingPrerequisite", () => {
  it("every earlier step blocks, including while-you-wait and optional steps", () => {
    expect(findPendingPrerequisite(steps, "w2", new Set())).toEqual({ key: "w1", name: "Priority Date" });
    expect(findPendingPrerequisite(steps, "a", new Set(["w1"]))).toEqual({ key: "w2", name: "Family" });
    expect(findPendingPrerequisite(steps, "c", new Set(["w1", "w2", "a", "b"]))).toEqual({
      key: "opt",
      name: "Joint sponsor",
    });
  });

  it("nothing blocks once every earlier step is complete", () => {
    expect(findPendingPrerequisite(steps, "c", new Set(["w1", "w2", "a", "b", "opt"]))).toBeNull();
    expect(findPendingPrerequisite(steps, "w1", new Set())).toBeNull();
  });

  it("message names the step in plain ASCII", () => {
    const text = pendingPrerequisiteMessage({ key: "a", name: "Access CEAC" });
    expect(text).toContain('"Access CEAC"');
    expect(/^[\x20-\x7E]*$/.test(text)).toBe(true);
  });
});

describe("applicantProgressErrorMessage", () => {
  it("explains server refusals instead of a network error", () => {
    expect(applicantProgressErrorMessage("APPLICANT_NOT_ON_STEP", "fallback")).toMatch(/does not apply/);
    expect(applicantProgressErrorMessage("UNKNOWN_APPLICANT", "fallback")).toMatch(/no longer on the case/);
    expect(applicantProgressErrorMessage("PRINCIPAL_CANNOT_JOIN_LATER", "fallback")).toMatch(/main applicant/);
    expect(applicantProgressErrorMessage("UPGRADE_REQUIRED", "fallback")).toMatch(/plan/);
  });

  it("falls back for unknown codes and network failures", () => {
    expect(applicantProgressErrorMessage(undefined, "fallback")).toBe("fallback");
    expect(applicantProgressErrorMessage("SERVER_ERROR", "fallback")).toBe("fallback");
  });
});
