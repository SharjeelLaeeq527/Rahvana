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
const result = (answers: QuestAnswers) =>
  new Function("answers", "return " + q2.result_logic)(pruneHiddenQuestAnswers(q2.screens, answers))
    .state as string;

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
    expect(visibleIds({ q2s1: "half_father", q2s2: "yes" })).toEqual(["q2s1", "q2s2", "q2s2b", "q2s6"]);
    expect(visibleIds({ q2s1: "half_father", q2s2: "no" })).toEqual([
      "q2s1", "q2s2", "q2s3", "q2s2b", "q2s6",
    ]);
  });

  it("step: the 'still in place' question only after a qualifying marriage", () => {
    expect(visibleIds({ q2s1: "step", q2s4: "yes" })).toEqual(["q2s1", "q2s4", "q2s4b"]);
    expect(visibleIds({ q2s1: "step", q2s4: "no" })).toEqual(["q2s1", "q2s4"]);
  });

  it("adopted never sees a father or step question", () => {
    const ids = visibleIds({ q2s1: "adopted" });
    for (const id of ["q2s2", "q2s2b", "q2s3", "q2s4", "q2s4b", "q2s6"]) expect(ids).not.toContain(id);
  });

  it("no 'Not applicable' option is left on a branched screen", () => {
    for (const s of q2.screens) expect(s.options.map((o) => o.value)).not.toContain("na");
  });
});

describe("F-4 q2 results", () => {
  it.each([
    [{ q2s1: "full", q2s6: "no" }, "pass"],
    [{ q2s1: "half_mother", q2s6: "no" }, "pass"],
    [{ q2s1: "half_father", q2s2: "yes", q2s2b: "sequential", q2s6: "no" }, "pass"],
    [{ q2s1: "half_father", q2s2: "yes", q2s2b: "overlapping", q2s6: "no" }, "review"],
    [{ q2s1: "half_father", q2s2: "no", q2s3: "legitimated", q2s2b: "sequential", q2s6: "no" }, "pass"],
    [{ q2s1: "half_father", q2s2: "no", q2s3: "bona_fide", q2s2b: "sequential", q2s6: "no" }, "pass"],
    [{ q2s1: "half_father", q2s2: "no", q2s3: "no", q2s2b: "sequential", q2s6: "no" }, "review"],
    [{ q2s1: "step", q2s4: "yes", q2s4b: "intact" }, "pass"],
    [{ q2s1: "step", q2s4: "yes", q2s4b: "ended_continuing" }, "caution"],
    [{ q2s1: "step", q2s4: "no" }, "stop"],
    [{ q2s1: "adopted", q2s5: "yes", q2s5b: "yes", q2s5c: "yes" }, "pass"],
    [{ q2s1: "adopted", q2s5: "no", q2s5b: "yes", q2s5c: "yes" }, "stop"],
    [{ q2s1: "adopted", q2s5: "yes", q2s5b: "no", q2s5c: "yes" }, "stop"],
    [{ q2s1: "adopted", q2s5: "yes", q2s5b: "yes", q2s5c: "no" }, "stop"],
    [{ q2s1: "adopted", q2s5: "yes", q2s5b: "unsure", q2s5c: "yes" }, "review"],
    [{ q2s1: "not_sibling" }, "stop"],
  ])("%j -> %s", (answers, want) => {
    expect(result(answers as QuestAnswers)).toBe(want);
  });

  it("a stale father answer does not affect an adopted sibling's result", () => {
    // The user first answered as half_father ("married to both mothers"), then switched to adopted.
    expect(
      result({ q2s1: "adopted", q2s5: "yes", q2s5b: "yes", q2s5c: "yes", q2s2: "yes", q2s2b: "overlapping" })
    ).toBe("pass");
  });
});

describe("other categories are unaffected", () => {
  it.each([["ir-2", ir2], ["ir-5", ir5]])("%s quests have no conditional screens", (_name, json) => {
    for (const q of quests(json)) {
      expect(visibleQuestScreenIndexes(q.screens, {})).toHaveLength(q.screens.length);
    }
  });
});

describe("Chapter 1 has no family roster step", () => {
  it("the family is handled in Chapter 2", () => {
    const keys = (f4 as any).chapters[0].steps.map((s: { step_key: string }) => s.step_key);
    expect(keys).not.toContain("step_1_f4_family");
  });
});
