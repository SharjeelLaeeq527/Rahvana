/**
 * F-4 (sibling of a U.S. citizen) interview prep category.
 * Checks the JSON files agree with each other and that the selection engine
 * picks the right questions for different sibling / family situations.
 */
import config from "@/data/interview-categories/f4-sibling/config.json";
import questionnaire from "@/data/interview-categories/f4-sibling/questionnaire.json";
import questionBank from "@/data/interview-categories/f4-sibling/question-bank.json";
import rules from "@/data/interview-categories/f4-sibling/rules.json";
import { DynamicQuestionSelectionEngine } from "@/lib/interview-prep/question-selection-engine";
import type { RulesConfig } from "@/lib/interview-prep/rules-loader";
import type { InterviewQuestion } from "@/data/interview-categories/schema";
import {
  getCategoryForJourney,
  isMultiCandidateCategorySlug,
  resolveCategorySlug,
} from "@/lib/interview-prep/journey-category-map";

const questions = questionBank.questions as unknown as InterviewQuestion[];
const engine = new DynamicQuestionSelectionEngine("f4-sibling", rules as unknown as RulesConfig);
const select = (answers: Record<string, unknown>) =>
  engine.selectQuestions(answers, questions).map((q) => q.id);

const baseAnswers = {
  applicant_age_range: "36-50",
  employment_status: "Employed",
  sibling_relationship_type: "Full Siblings (Same Mother and Father)",
  parents_married_at_birth: "Yes",
  communication_frequency: "Weekly",
  applicant_marital_status: "Never Married",
  has_children: "No",
  petition_filed_years_ago: "5-10 years",
  life_changes_since_filing: "No Major Changes",
  financial_sponsor: "Petitioner Alone",
  us_travel_history: "Never",
  previous_visa_refusal: "No",
  immigration_violation: "No",
  deportation_removal_history: "No",
};

describe("f4-sibling interview category data", () => {
  it("keeps slugs, counts and option values consistent", () => {
    expect(config.categorySlug).toBe("f4-sibling");
    expect(questionnaire.categorySlug).toBe("f4-sibling");
    expect(questionBank.categorySlug).toBe("f4-sibling");
    expect(rules.categorySlug).toBe("f4-sibling");
    expect(config.metadata.totalQuestions).toBe(questions.length);

    const intakeKeys = new Set(questionnaire.sections.flatMap((s) => s.questions.map((q) => q.key)));
    expect(config.metadata.totalIntakeQuestions).toBe(intakeKeys.size);

    // Every rule field (except caseType) is a real intake key
    for (const rule of rules.questionSelectionRules) {
      for (const c of rule.condition.conditions as Array<{ field: string }>) {
        if (c.field !== "caseType") expect(intakeKeys).toContain(c.field);
      }
    }
  });

  it("gives every question category at least one rule", () => {
    const ruled = new Set(rules.questionSelectionRules.flatMap((r) => r.actions.includeCategories));
    for (const q of questions) expect(ruled).toContain(q.category);
  });

  it("uses plain ASCII only", () => {
    const text = JSON.stringify([config, questionnaire, questionBank, rules]);
    expect(/[^\x00-\x7F]/.test(text)).toBe(false);
  });
});

describe("f4-sibling question selection", () => {
  it("asks the core questions and skips conditional ones for a simple full-sibling case", () => {
    const ids = select(baseAnswers);
    expect(ids).toEqual(expect.arrayContaining(["who-petitioned", "parents-names", "when-petition-filed", "why-immigrate"]));
    expect(ids).not.toContain("shared-parent");
    expect(ids).not.toContain("step-marriage-date");
    expect(ids).not.toContain("spouse-name");
    expect(ids).not.toContain("children-names-ages");
    expect(ids).not.toContain("visa-refusal-details");
    expect(ids).not.toContain("joint-sponsor");
  });

  it("adds half sibling and legitimation questions through the father", () => {
    const ids = select({
      ...baseAnswers,
      sibling_relationship_type: "Half Siblings (Same Father Only)",
      parents_married_at_birth: "No",
    });
    expect(ids).toEqual(expect.arrayContaining(["shared-parent", "shared-parent-marriages", "father-legitimation"]));
  });

  it("adds derivative spouse and children questions", () => {
    const ids = select({
      ...baseAnswers,
      applicant_marital_status: "Married",
      spouse_immigrating: "Yes",
      has_children: "Yes",
      child_aged_out: "Yes",
    });
    expect(ids).toEqual(
      expect.arrayContaining(["spouse-name", "marriage-date-place", "children-names-ages", "child-aged-out"])
    );
  });

  it("adds risk questions for refusals, joint sponsors and step siblings", () => {
    const ids = select({
      ...baseAnswers,
      sibling_relationship_type: "Stepsiblings (Through a Parent's Marriage)",
      previous_visa_refusal: "Yes",
      refused_visa_type: "Visitor / Tourist",
      financial_sponsor: "Petitioner With a Joint Sponsor",
    });
    expect(ids).toEqual(expect.arrayContaining(["step-marriage-date", "visa-refusal-details", "joint-sponsor"]));
    expect(ids).not.toContain("adoption-details");
  });
});

describe("f4-sibling journey mapping", () => {
  it("resolves F-4 journey keys and slugs", () => {
    expect(getCategoryForJourney("F-4")).toBe("f4-sibling");
    expect(getCategoryForJourney("F4")).toBe("f4-sibling");
    expect(getCategoryForJourney("f4_candidate2")).toBe("f4-sibling");
    expect(resolveCategorySlug("f4-sibling")).toBe("f4-sibling");
    expect(resolveCategorySlug("sibling")).toBe("f4-sibling");
    expect(isMultiCandidateCategorySlug("f4-sibling")).toBe(true);
  });

  it("does not change the other categories", () => {
    expect(resolveCategorySlug("IR-2")).toBe("ir-2-child");
    expect(resolveCategorySlug("IR-5")).toBe("ir-5-parent");
    expect(resolveCategorySlug("F-1")).toBe("f1-student");
  });
});
