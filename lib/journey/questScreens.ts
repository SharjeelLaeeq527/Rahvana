/**
 * Conditional screens for journey quests (QuestRenderer).
 *
 * A quest screen may carry `show_if`: { "<screenId>": ["value", ...], ... }. The screen is
 * shown only when EVERY listed screen's answer is one of the listed values (for a multi-select
 * answer, when any selected value is listed). Screens without `show_if` are always shown, so
 * existing quests are unaffected.
 *
 * Answers given on a screen that later becomes hidden (the user went back and changed an
 * earlier answer) are pruned before results are computed or saved, so a stale answer can never
 * decide a result or raise a flag.
 */

export type QuestAnswers = Record<string, string | string[] | undefined>;

export interface ConditionalScreen {
  id: string;
  show_if?: Record<string, string[]>;
}

export function isQuestScreenVisible(screen: ConditionalScreen, answers: QuestAnswers): boolean {
  const rule = screen.show_if;
  if (!rule) return true;
  return Object.entries(rule).every(([screenId, allowed]) => {
    const value = answers[screenId];
    if (Array.isArray(value)) return value.some((v) => allowed.includes(v));
    return typeof value === "string" && allowed.includes(value);
  });
}

/** Indexes of the screens visible for these answers, in order. */
export function visibleQuestScreenIndexes(
  screens: ConditionalScreen[],
  answers: QuestAnswers
): number[] {
  const out: number[] = [];
  for (let i = 0; i < screens.length; i++) {
    // Only answers of screens that are themselves visible count, so a chain of conditions
    // (B depends on A, C depends on B) collapses when A changes.
    const effective = pruneHiddenQuestAnswers(screens.slice(0, i), answers);
    if (isQuestScreenVisible(screens[i], effective)) out.push(i);
  }
  return out;
}

/** Next visible screen after `from`, or null when there is none (the quest is done). */
export function nextVisibleQuestScreen(
  screens: ConditionalScreen[],
  answers: QuestAnswers,
  from: number
): number | null {
  return visibleQuestScreenIndexes(screens, answers).find((i) => i > from) ?? null;
}

/** Previous visible screen before `from`, or null at the first one. */
export function previousVisibleQuestScreen(
  screens: ConditionalScreen[],
  answers: QuestAnswers,
  from: number
): number | null {
  const before = visibleQuestScreenIndexes(screens, answers).filter((i) => i < from);
  return before.length ? before[before.length - 1] : null;
}

/** The answers with every hidden screen's answer removed. Answers to unknown ids are kept. */
export function pruneHiddenQuestAnswers<T extends QuestAnswers>(
  screens: ConditionalScreen[],
  answers: T
): T {
  const out: QuestAnswers = { ...answers };
  const known = new Set(screens.map((s) => s.id));
  const kept: QuestAnswers = {};
  for (const [k, v] of Object.entries(out)) if (!known.has(k)) kept[k] = v;
  for (const screen of screens) {
    if (!(screen.id in out)) continue;
    // A screen is judged against the answers already kept, in screen order.
    if (isQuestScreenVisible(screen, kept)) kept[screen.id] = out[screen.id];
  }
  return kept as T;
}
