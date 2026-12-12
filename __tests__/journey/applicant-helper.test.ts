import {
    applicantMatchesRule,
    buildApplicantRoster,
    calculateUtcAge,
    getApplicantsForStep,
    getApplicantStepState,
    getApplicantsMissingDobForStep,
    getNextTodoApplicantForStep,
    getStepApplicantProgress,
  } from "@/lib/journey/applicantHelpers";
  import { getStepApplicantRules } from "@/lib/journey/applicantScope";
  import type { ApplicantVisibleWhen, JourneyApplicant } from "@/types/applicant";
  import type { CandidateProfile } from "@/types/candidate";
  import ir1 from "@/data/visa-category/ir-1.json";
  import ir2 from "@/data/visa-category/ir-2.json";
  import ir5 from "@/data/visa-category/ir-5.json";
  
  const NOW = new Date(Date.UTC(2026, 11, 1)); // 2026-12-01
  
  const person = (p: Partial<JourneyApplicant> & { id: string }): JourneyApplicant => ({
    relation: "Child",
    fullName: p.id,
    status: "active",
    removed: false,
    ...p,
  });
  
  const sibling = (derivatives: JourneyApplicant[]): CandidateProfile =>
    ({
      id: "candidate-1",
      label: "Candidate 1",
      relation: "Sibling",
      fullName: "Ali",
      dateOfBirth: "1990-05-01",
      visaCategory: "F-4",
      derivatives,
    }) as CandidateProfile;
  
  const perApplicant = (rule: ApplicantVisibleWhen = {}) => ({
    applicant_scope: "per_applicant" as const,
    applicant_visible_when: rule,
  });
  
  describe("calculateUtcAge", () => {
    it("counts the birthday boundary in UTC", () => {
      expect(calculateUtcAge("2010-12-01", NOW)).toBe(16);
      expect(calculateUtcAge("2010-12-02", NOW)).toBe(15);
    });
    it("rejects missing, malformed, impossible and future dates", () => {
      expect(calculateUtcAge(undefined, NOW)).toBeNull();
      expect(calculateUtcAge("01/02/2010", NOW)).toBeNull();
      expect(calculateUtcAge("2010-02-30", NOW)).toBeNull();
      expect(calculateUtcAge("2030-01-01", NOW)).toBeNull();
    });
  });
  
  describe("scope defaults", () => {
    it.each([
      ["IR-1", ir1],
      ["IR-2", ir2],
      ["IR-5", ir5],
    ])("%s steps are all case-scoped", (_name, config: any) => {
      for (const chapter of config.chapters ?? []) {
        for (const step of chapter.steps ?? []) {
          expect(getStepApplicantRules(step).scope).toBe("case");
        }
      }
    });
  
    it("reads scope from DB metadata when the raw field is absent", () => {
      expect(
        getStepApplicantRules({ metadata: { applicant_scope: "per_applicant" } }).scope
      ).toBe("per_applicant");
    });
  
    it("case steps return no sub-tasks", () => {
      const roster = buildApplicantRoster(sibling([person({ id: "drv-1" })]));
      expect(getApplicantsForStep({ applicant_scope: "case" }, roster, NOW)).toEqual([]);
    });
  });
  
  describe("roster + applicant_visible_when", () => {
    const spouse = person({ id: "drv-s", relation: "Spouse", dateOfBirth: "1992-01-01" });
    const teen = person({ id: "drv-t", dateOfBirth: "2009-06-01" });
    const kid = person({ id: "drv-k", dateOfBirth: "2018-06-01" });
    const noDob = person({ id: "drv-n" });
    const removed = person({ id: "drv-r", status: "removed", removed: true });
    const later = person({ id: "drv-l", status: "joining_later", dateOfBirth: "2008-01-01" });
    const roster = buildApplicantRoster(sibling([spouse, teen, kid, noDob, removed, later]));
  
    it("principal first, removed excluded", () => {
      expect(roster.map((a) => a.id)).toEqual(["principal", "drv-s", "drv-t", "drv-k", "drv-n", "drv-l"]);
    });
  
    it("selects by relation", () => {
      const ids = getApplicantsForStep(perApplicant({ relation: ["Child"] }), roster, NOW).map((a) => a.id);
      expect(ids).toEqual(["drv-t", "drv-k", "drv-n", "drv-l"]);
    });
  
    it("minAge uses DOB and never matches a missing DOB", () => {
      const ids = getApplicantsForStep(perApplicant({ minAge: 16, status: ["active"] }), roster, NOW).map(
        (a) => a.id
      );
      expect(ids).toEqual(["principal", "drv-s", "drv-t"]);
      expect(
        getApplicantsMissingDobForStep(perApplicant({ minAge: 16 }), roster).map((a) => a.id)
      ).toEqual(["drv-n"]);
    });
  
    it("status filter excludes joining_later when only active is allowed", () => {
      expect(applicantMatchesRule(later, { status: ["active"] }, NOW)).toBe(false);
      expect(applicantMatchesRule(later, undefined, NOW)).toBe(true);
    });
  });
  
  describe("getStepApplicantProgress", () => {
    const a = person({ id: "drv-a" });
    const b = person({ id: "drv-b" });
    const later = person({ id: "drv-l", status: "joining_later" });
    const roster = buildApplicantRoster(sibling([a, b, later]));
    const step = perApplicant({ relation: ["Child"] });
  
    it("missing entries are todo; parent incomplete while one counted is todo", () => {
      const p = getStepApplicantProgress(step, { applicants: { "drv-a": { status: "done" } } }, roster);
      expect(p).toMatchObject({ done: 1, counted: 2, todo: 1, joiningLater: 1, isComplete: false, pct: 50 });
    });
  
    it("roster and step joining_later are not counted", () => {
      const p = getStepApplicantProgress(
        step,
        { applicants: { "drv-a": { status: "done" }, "drv-b": { status: "joining_later" } } },
        roster
      );
      expect(p).toMatchObject({ done: 1, counted: 1, joiningLater: 2, isComplete: true });
    });
  
    it("an empty set never completes", () => {
      const p = getStepApplicantProgress(perApplicant({ relation: ["Spouse"] }), {}, roster);
      expect(p).toMatchObject({ counted: 0, isComplete: false, pct: 0 });
    });
  
    it("completes when everyone matching is joining later (nothing left to do now)", () => {
      const p = getStepApplicantProgress(
        step,
        { applicants: { "drv-a": { status: "joining_later" }, "drv-b": { status: "joining_later" } } },
        roster
      );
      expect(p).toMatchObject({ counted: 0, joiningLater: 3, isComplete: true, pct: 100 });
    });
  
    it("adding a person reopens; removing keeps history but stops counting", () => {
      const done = { applicants: { "drv-a": { status: "done" as const }, "drv-b": { status: "done" as const } } };
      expect(getStepApplicantProgress(step, done, roster).isComplete).toBe(true);
  
      const withNew = buildApplicantRoster(sibling([a, b, later, person({ id: "drv-c" })]));
      expect(getStepApplicantProgress(step, done, withNew).isComplete).toBe(false);
  
      const withRemoved = buildApplicantRoster(
        sibling([a, { ...b, status: "removed", removed: true }, later])
      );
      const p = getStepApplicantProgress(step, done, withRemoved);
      expect(p).toMatchObject({ counted: 1, done: 1, isComplete: true });
    });
  
    it("an old saved joining_later on the main applicant reads as todo", () => {
      expect(getApplicantStepState({ principal: { status: "joining_later" } }, "principal").status).toBe("todo");
      expect(getApplicantStepState({ "drv-a": { status: "joining_later" } }, "drv-a").status).toBe("joining_later");
    });
  
    it("next todo person wraps around the same parent", () => {
      const meta = { applicants: { "drv-a": { status: "done" as const } } };
      expect(getNextTodoApplicantForStep(step, meta, roster, "drv-a")?.id).toBe("drv-b");
      expect(getNextTodoApplicantForStep(step, { applicants: {} }, roster, "drv-b")?.id).toBe("drv-a");
    });
  });
  