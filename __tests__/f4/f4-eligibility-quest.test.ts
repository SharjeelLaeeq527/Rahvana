/**
 * F-4 eligibility quest branching (step_1_1, quest q2 "The sibling relationship qualifies").
 * Risk: a user sees questions for another relationship type (father questions after picking
 * "adopted"), or an answer left on a screen that no longer applies decides the result.
 */

import f4 from "@/data/visa-category/f-4.json";
import ir2 from "@/data/visa-category/ir-2.json";
import ir5 from "@/data/visa-category/ir-5.json";
import {
  isQuestScreenVisible,
  nextVisibleQuestScreen,
  previousVisibleQuestScreen,
  pruneHiddenQuestAnswers,
  visibleQuestScreenIndexes,
  type ConditionalScreen,
  type QuestAnswers,
} from "@/lib/journey/questScreens";

type Screen = { id: string; show_if?: Record<string, string[]>; options: { value: string }[] };
type Quest = { id: string; screens: Screen[]; result_logic: string };

const quests = (json: any): Quest[] => json.chapters[0].steps[0].quest_data.quests;
const q2 = quests(f4).find((q) => q.id === "q2")!;
const visibleIds = (answers: QuestAnswers) =>
  visibleQuestScreenIndexes(q2.screens, answers).map((i) => q2.screens[i].id);
const evaluate = (answers: QuestAnswers) =>
  new Function("answers", "return " + q2.result_logic)(
    pruneHiddenQuestAnswers(q2.screens, answers)
  ) as { state: string; title: string };
const result = (answers: QuestAnswers) => evaluate(answers).state;

describe("questScreens helper", () => {
  const screens: ConditionalScreen[] = [
    { id: "a" },
    { id: "b", show_if: { a: ["x"] } },
    { id: "c", show_if: { b: ["y"] } },
    { id: "d" },
  ];

  it("shows unconditional screens and follows chained conditions", () => {
    expect(visibleQuestScreenIndexes(screens, {})).toEqual([0, 3]);
    expect(visibleQuestScreenIndexes(screens, { a: "x" })).toEqual([0, 1, 3]);
    expect(visibleQuestScreenIndexes(screens, { a: "x", b: "y" })).toEqual([0, 1, 2, 3]);
    // Changing the first answer hides the whole chain, even with a stale b answer.
    expect(visibleQuestScreenIndexes(screens, { a: "z", b: "y" })).toEqual([0, 3]);
  });

  it("steps forward and back over hidden screens", () => {
    expect(nextVisibleQuestScreen(screens, { a: "z" }, 0)).toBe(3);
    expect(nextVisibleQuestScreen(screens, { a: "z" }, 3)).toBeNull();
    expect(previousVisibleQuestScreen(screens, { a: "z" }, 3)).toBe(0);
    expect(previousVisibleQuestScreen(screens, {}, 0)).toBeNull();
  });

  it("prunes answers of hidden screens and keeps the rest", () => {
    expect(pruneHiddenQuestAnswers(screens, { a: "z", b: "y", c: "1", d: "2", other: "k" })).toEqual(
      { a: "z", d: "2", other: "k" }
    );
  });

  it("matches multi-select answers on any selected value", () => {
    expect(isQuestScreenVisible({ id: "s", show_if: { m: ["p"] } }, { m: ["q", "p"] })).toBe(true);
    expect(isQuestScreenVisible({ id: "s", show_if: { m: ["p"] } }, { m: ["q"] })).toBe(false);
  });
});

describe("F-4 q2: each relationship type sees only its own questions", () => {
  it.each([
    ["full", ["q2s1", "q2s6"]],
    ["half_mother", ["q2s1", "q2s6"]],
    ["adopted", ["q2s1", "q2s5", "q2s5b", "q2s5c"]],
    ["unsure", ["q2s1"]],
  ])("%s", (type, expected) => {
    expect(visibleIds({ q2s1: type })).toEqual(expected);
  });

  it("half_father: father questions; legitimation only for a birth outside marriage", () => {
    expect(visibleIds({ q2s1: "half_father", q2s2: "yes" })).toEqual([
      "q2s1", "q2s2", "q2s2b", "q2s2c", "q2s6",
    ]);
    expect(visibleIds({ q2s1: "half_father", q2s2: "no" })).toEqual([
      "q2s1", "q2s2", "q2s2b", "q2s2c", "q2s3", "q2s6",
    ]);
  });

  it("step: the 'still in place' question only after a qualifying marriage", () => {
    expect(visibleIds({ q2s1: "step", q2s4: "yes" })).toEqual(["q2s1", "q2s4", "q2s4b"]);
    expect(visibleIds({ q2s1: "step", q2s4: "no" })).toEqual(["q2s1", "q2s4"]);
  });

  it("step: the 'continuing relationship evidence' question only after ended step-relationship", () => {
    expect(visibleIds({ q2s1: "step", q2s4: "yes", q2s4b: "intact" })).toEqual(["q2s1", "q2s4", "q2s4b"]);
    expect(visibleIds({ q2s1: "step", q2s4: "yes", q2s4b: "ended_continuing" })).toEqual(
      ["q2s1", "q2s4", "q2s4b", "q2s4c"]
    );
    expect(visibleIds({ q2s1: "step", q2s4: "yes", q2s4b: "ended_no_relationship" })).toEqual(
      ["q2s1", "q2s4", "q2s4b"]
    );
  });

  it("adopted: the 'adoption document type' question only after a qualifying adoption", () => {
    expect(visibleIds({ q2s1: "adopted", q2s5: "yes", q2s5b: "yes" })).toEqual([
      "q2s1", "q2s5", "q2s5b", "q2s5c", "q2s5d",
    ]);
    expect(visibleIds({ q2s1: "adopted", q2s5: "yes", q2s5b: "no" })).toEqual([
      "q2s1", "q2s5", "q2s5b", "q2s5c",
    ]);
    expect(visibleIds({ q2s1: "adopted", q2s5: "no" })).toEqual(["q2s1", "q2s5", "q2s5b", "q2s5c"]);
  });

  it("adopted: an adoption after the age limits can be answered", () => {
    const q2s5 = q2.screens.find((s) => s.id === "q2s5")!;
    expect(q2s5.options.map((o) => o.value)).toContain("no");
  });

  it("adopted never sees a father or step question", () => {
    const ids = visibleIds({ q2s1: "adopted" });
    for (const id of ["q2s2", "q2s2b", "q2s3", "q2s4", "q2s4b", "q2s4c", "q2s6"]) expect(ids).not.toContain(id);
  });

  it("no 'Not applicable' option is left on a branched screen", () => {
    for (const s of q2.screens) expect(s.options.map((o) => o.value)).not.toContain("na");
  });
});

describe("F-4 q2 results", () => {
  const ADOPTED_OK = { q2s1: "adopted", q2s5: "yes", q2s5b: "yes", q2s5c: "yes", q2s5d: "yes" };
  it.each([
    [{ q2s1: "full", q2s6: "no" }, "pass"],
    [{ q2s1: "half_mother", q2s6: "no" }, "pass"],
    [{ q2s1: "half_father", q2s2: "yes", q2s2b: "yes", q2s2c: "no_overlap", q2s6: "no" }, "pass"],
    [{ q2s1: "half_father", q2s2: "yes", q2s2b: "no", q2s6: "no" }, "review"],
    [{ q2s1: "half_father", q2s2: "no", q2s2b: "yes", q2s3: "legitimated", q2s6: "no" }, "pass"],
    [{ q2s1: "half_father", q2s2: "no", q2s2b: "yes", q2s3: "no", q2s6: "no" }, "stop"],
    [{ q2s1: "step", q2s4: "yes", q2s4b: "intact" }, "pass"],
    [{ q2s1: "step", q2s4: "yes", q2s4b: "ended_no_relationship" }, "stop"],
    [{ q2s1: "step", q2s4: "no" }, "stop"],
    [ADOPTED_OK, "pass"],
    [{ ...ADOPTED_OK, q2s5b: "no" }, "stop"],
    [{ q2s1: "adopted", q2s5: "no" }, "stop"],
    [{ q2s1: "not_sibling" }, "stop"],
  ])("%j -> %s", (answers, want) => {
    expect(result(answers as QuestAnswers)).toBe(want);
  });

  // Overlapping paternal marriages go to legal review, not a stop: a polygamous marriage
  // can be valid where it took place (e.g. Pakistan), so it is not per se disqualifying.
  it("overlapping paternal marriages need legal review", () => {
    const base = { q2s1: "half_father", q2s2: "yes", q2s2b: "yes", q2s6: "no" };
    expect(result({ ...base, q2s2c: "overlapping" })).toBe("review");
    expect(result({ ...base, q2s2c: "unsure" })).toBe("review");
  });

  it("half-sibling without legitimation or father-child relationship stops", () => {
    expect(result({ q2s1: "half_father", q2s2: "no", q2s2b: "yes", q2s3: "no", q2s6: "no" })).toBe("stop");
  });

  it("an ended step-marriage always needs review; the evidence answer decides the advice", () => {
    const base = { q2s1: "step", q2s4: "yes", q2s4b: "ended_continuing" };
    const withEvidence = evaluate({ ...base, q2s4c: "yes" });
    const noEvidence = evaluate({ ...base, q2s4c: "relationship_no_evidence" });
    const unsure = evaluate({ ...base, q2s4c: "unsure" });
    expect([withEvidence.state, noEvidence.state, unsure.state]).toEqual(["review", "review", "review"]);
    expect(noEvidence.title).not.toBe(withEvidence.title);
    expect(unsure.title).toBe(noEvidence.title);
  });

  it("adoption needs a court decree, not a guardianship order", () => {
    expect(result({ ...ADOPTED_OK, q2s5d: "no" })).toBe("stop");
    expect(result({ ...ADOPTED_OK, q2s5d: "unsure" })).toBe("review");
  });

  it("adopted siblings who do not share a parent stop (never pass)", () => {
    expect(result({ ...ADOPTED_OK, q2s5c: "no" })).toBe("stop");
    expect(result({ ...ADOPTED_OK, q2s5c: "unsure" })).toBe("review");
  });

  it("a stale father answer does not affect an adopted sibling's result", () => {
    // The user first answered as half_father ("married to both mothers"), then switched to adopted.
    expect(result({ q2s1: "adopted", q2s5: "yes", q2s5b: "yes", q2s2: "yes", q2s2b: "no" })).toBe("pass");
  });
});

describe("other categories are unaffected", () => {
  it.each([["ir-2", ir2], ["ir-5", ir5]])("%s quests have no conditional screens", (_name, json) => {
    for (const q of quests(json)) {
      expect(visibleQuestScreenIndexes(q.screens, {})).toHaveLength(q.screens.length);
    }
  });
});

describe("F-4 Q3: Evidence validation", () => {
  const q3 = quests(f4).find((q) => q.id === "q3")!;
  const q3Result = (answers: QuestAnswers) =>
    new Function("answers", "return " + q3.result_logic)(pruneHiddenQuestAnswers(q3.screens, answers))
      .state as string;

  it("requires both petitioner and beneficiary birth certificates for all relationship types", () => {
    // Missing petitioner birth cert
    expect(q3Result({ q2s1: "full", q3s1: ["beneficiary_birth"], q3s2: "match", q3s4: "na" })).toBe("stop");
    // Missing beneficiary birth cert
    expect(q3Result({ q2s1: "full", q3s1: ["petitioner_birth"], q3s2: "match", q3s4: "na" })).toBe("stop");
    // Missing both
    expect(q3Result({ q2s1: "full", q3s1: [], q3s2: "match", q3s4: "na" })).toBe("stop");
  });

  it("requires father's marriage certificate for half-siblings through father", () => {
    expect(
      q3Result({
        q2s1: "half_father",
        q3s1: ["petitioner_birth", "beneficiary_birth"],
        q3s2: "match",
        q3s4: "na",
      })
    ).toBe("stop");
    expect(
      q3Result({
        q2s1: "half_father",
        q3s1: ["petitioner_birth", "beneficiary_birth", "parents_marriage"],
        q3s2: "match",
        q3s4: "na",
      })
    ).toBe("pass");
  });

  it("requires step-marriage certificate for step-siblings", () => {
    expect(
      q3Result({
        q2s1: "step",
        q3s1: ["petitioner_birth", "beneficiary_birth"],
        q3s2: "match",
        q3s4: "na",
      })
    ).toBe("stop");
    expect(
      q3Result({
        q2s1: "step",
        q3s1: ["petitioner_birth", "beneficiary_birth", "step_marriage"],
        q3s2: "match",
        q3s4: "na",
      })
    ).toBe("pass");
  });

  it("requires adoption decree for adopted siblings", () => {
    expect(
      q3Result({
        q2s1: "adopted",
        q3s1: ["petitioner_birth", "beneficiary_birth"],
        q3s2: "match",
        q3s4: "na",
      })
    ).toBe("stop");
    expect(
      q3Result({
        q2s1: "adopted",
        q3s1: ["petitioner_birth", "beneficiary_birth", "adoption"],
        q3s2: "match",
        q3s4: "na",
      })
    ).toBe("pass");
  });

  it("requires legitimation or father-child evidence for half-siblings born to unmarried parents", () => {
    expect(
      q3Result({
        q2s1: "half_father",
        q2s2: "no",
        q3s1: ["petitioner_birth", "beneficiary_birth", "parents_marriage"],
        q3s2: "match",
        q3s4: "na",
      })
    ).toBe("stop");
    expect(
      q3Result({
        q2s1: "half_father",
        q2s2: "no",
        q3s1: ["petitioner_birth", "beneficiary_birth", "parents_marriage", "legitimation"],
        q3s2: "match",
        q3s4: "na",
      })
    ).toBe("pass");
    expect(
      q3Result({
        q2s1: "half_father",
        q2s2: "no",
        q3s1: ["petitioner_birth", "beneficiary_birth", "parents_marriage", "father_child_evidence"],
        q3s2: "match",
        q3s4: "na",
      })
    ).toBe("pass");
  });
});

describe("F-4 Q4: Beneficiary screening and planning", () => {
  const q4 = quests(f4).find((q) => q.id === "q4")!;
  const q4Result = (answers: QuestAnswers) =>
    new Function("answers", "return " + q4.result_logic)(pruneHiddenQuestAnswers(q4.screens, answers))
      .state as string;

  it("requires affirmative answer to separate petitions question", () => {
    // 'no' or 'unsure' should trigger caution
    expect(
      q4Result({
        q4s1: "no",
        q4s1b: "no",
        q4s2: "no",
        q4s3: "no",
        q4s4: "no",
        q4s5: "yes",
      })
    ).toBe("caution");
    expect(
      q4Result({
        q4s1: "no",
        q4s1b: "no",
        q4s2: "no",
        q4s3: "no",
        q4s4: "unsure",
        q4s5: "yes",
      })
    ).toBe("caution");
    // 'yes' should allow pass if other conditions met
    expect(
      q4Result({
        q4s1: "no",
        q4s1b: "no",
        q4s2: "no",
        q4s3: "no",
        q4s4: "yes",
        q4s5: "yes",
      })
    ).toBe("pass");
  });

  it("requires affirmative answer to F-4 wait understanding question", () => {
    // 'no' or 'unsure' should trigger caution
    expect(
      q4Result({
        q4s1: "no",
        q4s1b: "no",
        q4s2: "no",
        q4s3: "no",
        q4s4: "yes",
        q4s5: "no",
      })
    ).toBe("caution");
    expect(
      q4Result({
        q4s1: "no",
        q4s1b: "no",
        q4s2: "no",
        q4s3: "no",
        q4s4: "yes",
        q4s5: "unsure",
      })
    ).toBe("caution");
    // 'yes' should allow pass if other conditions met
    expect(
      q4Result({
        q4s1: "no",
        q4s1b: "no",
        q4s2: "no",
        q4s3: "no",
        q4s4: "yes",
        q4s5: "yes",
      })
    ).toBe("pass");
  });

  it("flags criminal history for review", () => {
    expect(
      q4Result({
        q4s1: "no",
        q4s1b: "no",
        q4s2: "yes",
        q4s3: "no",
        q4s4: "yes",
        q4s5: "yes",
      })
    ).toBe("review");
  });

  it("flags U.S. presence violations for review", () => {
    expect(
      q4Result({
        q4s1: "no",
        q4s1b: "no",
        q4s2: "no",
        q4s3: "yes",
        q4s4: "yes",
        q4s5: "yes",
      })
    ).toBe("review");
  });

  it("flags removal/deportation/fraud for review", () => {
    expect(
      q4Result({
        q4s1: "no",
        q4s1b: "yes",
        q4s2: "no",
        q4s3: "no",
        q4s4: "yes",
        q4s5: "yes",
      })
    ).toBe("review");
  });

  it("allows pass only when all conditions are met", () => {
    expect(
      q4Result({
        q4s1: "no",
        q4s1b: "no",
        q4s2: "no",
        q4s3: "no",
        q4s4: "yes",
        q4s5: "yes",
      })
    ).toBe("pass");
  });
});
