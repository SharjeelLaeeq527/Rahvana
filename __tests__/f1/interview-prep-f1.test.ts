/**
 * F-1 interview prep: question bank additions, selection rules, and the practice coaching helpers
 * (brevity, 214(b) intent, DS-160 consistency). These check practice feedback only, never a
 * visa outcome.
 */
import bank from "@/data/interview-categories/f1-student/question-bank.json";
import rules from "@/data/interview-categories/f1-student/rules.json";
import { scoreBrevity, averageBrevityScore, countWords, F1_BREVITY_TARGET } from "@/lib/interview-prep/f1/brevity";
import { coachIntentAnswer } from "@/lib/interview-prep/f1/intentCoaching";
import { checkDs160Consistency } from "@/lib/interview-prep/f1/ds160Consistency";

type Q = { id: string; category: string; question: string; priority: string };
type Rule = { id: string; actions: { includeCategories: string[] } };

const questions = (bank as unknown as { questions: Q[] }).questions;
const ruleList = (rules as unknown as { questionSelectionRules: Rule[] }).questionSelectionRules;

describe("F-1 question bank", () => {
  it("has unique question ids", () => {
    const ids = questions.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("covers the new intent, online presence and DS-160 consistency categories", () => {
    const cats = new Set(questions.map((q) => q.category));
    expect(cats.has("Intent and Ties")).toBe(true);
    expect(cats.has("Online Presence")).toBe(true);
    expect(cats.has("DS-160 Consistency")).toBe(true);
  });

  it("has funding drill questions in the Financial Status category", () => {
    const funding = questions.filter((q) => q.id.startsWith("funding-"));
    expect(funding.length).toBeGreaterThanOrEqual(3);
    expect(funding.every((q) => q.category === "Financial Status")).toBe(true);
  });

  it("has a social media question", () => {
    expect(questions.some((q) => q.id === "online-accounts")).toBe(true);
  });

  it("keeps the question bank plain ASCII", () => {
    const raw = JSON.stringify(bank);
    expect(/[^\x00-\x7F]/.test(raw)).toBe(false);
  });

  it("selects every new category through a rule, so the selection engine can pick them", () => {
    const included = new Set(ruleList.flatMap((r) => r.actions.includeCategories));
    for (const cat of ["Intent and Ties", "Online Presence", "DS-160 Consistency", "Financial Status"]) {
      expect(included.has(cat)).toBe(true);
    }
  });

  it("keeps the original 55 questions intact", () => {
    const originalIds = ["study-why-us", "finance-sponsor-identity"];
    for (const id of originalIds) expect(questions.some((q) => q.id === id)).toBe(true);
    expect(questions.length).toBeGreaterThanOrEqual(55);
  });
});

describe("brevity scoring", () => {
  it("counts words and treats blank text as zero", () => {
    expect(countWords("  one two   three ")).toBe(3);
    expect(countWords("")).toBe(0);
    expect(countWords(null)).toBe(0);
  });

  it("scores a target-length answer at 100", () => {
    const words = Array.from({ length: 30 }, () => "word").join(" ");
    expect(scoreBrevity(words)).toEqual({ wordCount: 30, band: "target", score: 100 });
  });

  it("scores a short answer below the target minimum", () => {
    const r = scoreBrevity("I will study engineering.");
    expect(r.band).toBe("short");
    expect(r.score).toBeLessThan(100);
  });

  it("penalises an answer over the maximum by 2 points per extra word", () => {
    const words = Array.from({ length: F1_BREVITY_TARGET.maxWords + 10 }, () => "w").join(" ");
    expect(scoreBrevity(words)).toMatchObject({ band: "long", score: 80 });
  });

  it("never scores below zero", () => {
    const words = Array.from({ length: 500 }, () => "w").join(" ");
    expect(scoreBrevity(words).score).toBe(0);
  });

  it("skips empty answers when averaging", () => {
    const words = Array.from({ length: 30 }, () => "word").join(" ");
    expect(averageBrevityScore([words, "", null])).toBe(100);
    expect(averageBrevityScore(["", null])).toBeNull();
  });
});

describe("214(b) intent coaching", () => {
  it("recognises a clear return plan with home ties", () => {
    const r = coachIntentAnswer("After my degree I will return to Pakistan. My family and my business are there.");
    expect(r.hasReturnPlan).toBe(true);
    expect(r.homeTiesNamed).toEqual(expect.arrayContaining(["my family", "my business"]));
    expect(r.tips).toEqual([]);
  });

  it("asks for a return plan when none is named", () => {
    const r = coachIntentAnswer("I want to learn more about computers.");
    expect(r.hasReturnPlan).toBe(false);
    expect(r.tips.some((t) => /return to Pakistan/.test(t))).toBe(true);
  });

  it("flags a stay-in-US phrase and asks the student to rephrase", () => {
    const r = coachIntentAnswer("I would like to stay in the US and get a green card after graduation.");
    expect(r.stayRiskPhrases.length).toBeGreaterThan(0);
    expect(r.tips.some((t) => /stay in the US/.test(t))).toBe(true);
  });

  it("asks for an answer when the text is empty", () => {
    expect(coachIntentAnswer("").tips[0]).toMatch(/Answer the question/);
  });

  it("does not describe its output as a prediction", () => {
    // The return type has no outcome or probability field.
    const r = coachIntentAnswer("x");
    expect(Object.keys(r).sort()).toEqual(["hasReturnPlan", "homeTiesNamed", "stayRiskPhrases", "tips"]);
  });
});

describe("DS-160 consistency", () => {
  const facts = {
    schoolName: "Lahore University of Management Sciences",
    programName: "MS Computer Science",
    startDate: "August 2027",
    annualCost: "45000",
  };

  it("passes when the answer repeats every filled-in fact", () => {
    const answer =
      "I study MS Computer Science at Lahore University of Management Sciences from August 2027. The first year costs 45000.";
    const r = checkDs160Consistency(facts, answer);
    expect(r.consistent).toBe(true);
    expect(r.mismatches).toEqual([]);
  });

  it("reports the facts the answer leaves out", () => {
    const r = checkDs160Consistency(facts, "I study computer science somewhere in the US.");
    expect(r.consistent).toBe(false);
    expect(r.mismatches).toEqual(expect.arrayContaining(["schoolName", "startDate", "annualCost"]));
  });

  it("compares amounts by digits, so commas and currency do not matter", () => {
    const r = checkDs160Consistency({ annualCost: "45000" }, "It costs US$ 45,000 a year.");
    expect(r.consistent).toBe(true);
  });

  it("skips facts the applicant did not fill in", () => {
    const r = checkDs160Consistency({ programName: "MS Computer Science" }, "MS Computer Science");
    expect(r.checks).toHaveLength(1);
    expect(r.consistent).toBe(true);
  });
});
