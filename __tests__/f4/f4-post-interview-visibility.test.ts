/**
 * F-4 chapter 3 after the interview. Step 3.10 "Confirm Interview Outcome" is per person,
 * so each person's outcome is saved under case_data.applicants[id] (applicant-scoped keys).
 * Risk: steps 3.11 / 3.11b / 3.12 / 3.13 read the outcome only at the top level and never
 * appear, or a family with mixed outcomes gets stuck because 3.11 waits for the person who
 * got a 221(g).
 */

import f4 from "@/data/visa-category/f-4.json";
import { getActiveStepsForStage } from "@/app/components/journey-engine/journeyHelpers";
import {
  getApplicantsForStep,
  getStepApplicantProgress,
} from "@/lib/journey/applicantHelpers";
import { attachApplicantFacts, getVisibilityViews } from "@/lib/journey/applicantFacts";
import { getStepApplicantRules } from "@/lib/journey/applicantScope";
import { resolveServerStepRules } from "@/lib/journey/applicantStepRules";
import type { JourneyApplicant } from "@/types/applicant";

const CH3 = (f4 as any).chapters.findIndex((c: any) => c.chapter_key === "chapter_3");
const step = (key: string) =>
  (f4 as any).chapters[CH3].steps.find((s: any) => s.step_key === key);
const postInterview = (metadata: Record<string, unknown>) =>
  getActiveStepsForStage(f4 as any, CH3, metadata)
    .map((s: any) => s.step_key)
    .filter((k: string) => /^step_3_1[1-3]/.test(k));

const roster: JourneyApplicant[] = [
  { id: "principal", relation: "Principal", fullName: "Ali", status: "active", removed: false },
  { id: "drv-child1", relation: "Child", fullName: "Sara", status: "active", removed: false },
];

describe("step visibility after the interview", () => {
  it("shows the issuance step once a person (not only the case) is approved", () => {
    expect(postInterview({ applicants: { principal: { interviewOutcome: "approved" } } })).toEqual([
      "step_3_11",
    ]);
  });

  it("shows both branches for a family with mixed outcomes", () => {
    const md = {
      applicants: {
        principal: { interviewOutcome: "approved" },
        "drv-child1": { interviewOutcome: "221g", outcome221gSubtype: "docs_requested" },
      },
    };
    expect(postInterview(md).sort()).toEqual(
      ["step_3_11", "step_3_11b", "step_3_12", "step_3_13"].sort()
    );
  });

  it("keeps a 221(g) person's subtype with their own outcome (no cross-person mixing)", () => {
    // Principal's subtype is further_review only; the child has no subtype. 3.12 needs
    // docs_requested / both on the SAME person who has the 221(g).
    const md = {
      applicants: {
        principal: { interviewOutcome: "221g", outcome221gSubtype: "further_review" },
        "drv-child1": { interviewOutcome: "approved" },
      },
    };
    const keys = postInterview(md);
    expect(keys).toContain("step_3_13");
    expect(keys).not.toContain("step_3_12");
  });

  it("still works for an outcome saved at the top level (older saves, other categories)", () => {
    expect(postInterview({ interviewOutcome: "approved" })).toEqual(["step_3_11"]);
    expect(postInterview({})).toEqual([]);
  });

  it("ignores non-applicant-scoped keys inside a person's entry", () => {
    // A person entry must never override case-level facts such as the filing method.
    const views = getVisibilityViews({
      filingMethod: "paper",
      applicants: { principal: { filingMethod: "online", interviewOutcome: "approved" } },
    });
    expect(views.every((v) => v.filingMethod === "paper")).toBe(true);
  });
});

describe("who each post-interview step is for", () => {
  const mixed = {
    applicants: {
      principal: { interviewOutcome: "approved" },
      "drv-child1": { interviewOutcome: "221g", outcome221gSubtype: "docs_requested" },
    },
  };
  const people = attachApplicantFacts(roster, mixed);

  it("derives the per-person rule from the step's own visible_when", () => {
    expect(getStepApplicantRules(step("step_3_11")).applicantVisibleWhen?.facts).toEqual({
      interviewOutcome: ["approved"],
    });
    // Case-wide steps and per-person steps without outcome rules get no facts rule.
    expect(getStepApplicantRules(step("step_3_1")).applicantVisibleWhen?.facts).toBeUndefined();
  });

  it("lists only the approved person on 3.11 and only the 221(g) person on 3.11b", () => {
    expect(getApplicantsForStep(step("step_3_11"), people).map((p) => p.id)).toEqual(["principal"]);
    expect(getApplicantsForStep(step("step_3_11b"), people).map((p) => p.id)).toEqual([
      "drv-child1",
    ]);
  });

  it("lets 3.11 complete without waiting for the person who got a 221(g)", () => {
    const progress = getStepApplicantProgress(
      step("step_3_11"),
      { applicants: { principal: { status: "done" } } },
      people
    );
    expect(progress).toMatchObject({ counted: 1, done: 1, isComplete: true });
  });

  it("applies an administrative-processing selection to that person's 221(g) subtype", () => {
    const ap = attachApplicantFacts(roster, {
      applicants: {
        "drv-child1": { interviewOutcome: "221g", twentyTwoOneGSelections: { admin_processing: true } },
      },
    });
    expect(getApplicantsForStep(step("step_3_13"), ap).map((p) => p.id)).toEqual(["drv-child1"]);
  });

  it("without attached facts the roster rules are unchanged", () => {
    expect(getApplicantsForStep(step("step_3_11"), roster)).toHaveLength(2);
  });
});

describe("server step rules", () => {
  it("come from the JSON, not stale seeded metadata", () => {
    const seeded = {
      step_key: "step_3_11",
      metadata: { applicant_scope: "per_applicant", applicant_visible_when: { status: ["active"] } },
    };
    const rules = resolveServerStepRules(seeded, "f4");
    expect(rules.scope).toBe("per_applicant");
    expect(rules.applicantVisibleWhen?.facts).toEqual({ interviewOutcome: ["approved"] });
  });

  it("fall back to the row metadata for a step the JSON does not have", () => {
    const rules = resolveServerStepRules(
      { step_key: "step_not_in_json", metadata: { applicant_scope: "per_applicant" } },
      "f4"
    );
    expect(rules.scope).toBe("per_applicant");
  });
});
