/**
 * Brevity scoring for F-1 interview practice answers.
 *
 * Criteria (product choice, draft): an answer of 15 to 60 words is "target". Student
 * interviews are short, so very long answers hide the key point. Very short answers may not
 * answer the question. This score measures answer length only. It does NOT predict a visa
 * outcome, and it must not be shown as one.
 */

export const F1_BREVITY_TARGET = { minWords: 15, maxWords: 60 } as const;

export type BrevityBand = "empty" | "short" | "target" | "long";

export interface BrevityResult {
  wordCount: number;
  band: BrevityBand;
  /** 0 to 100. 100 inside the target range; falls off outside it. */
  score: number;
}

/** Word count of a transcript. Splits on whitespace; empty or blank text counts as 0. */
export function countWords(text: string | null | undefined): number {
  if (!text) return 0;
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

/** Brevity band and score for one answer. */
export function scoreBrevity(text: string | null | undefined): BrevityResult {
  const wordCount = countWords(text);
  const { minWords, maxWords } = F1_BREVITY_TARGET;

  if (wordCount === 0) return { wordCount, band: "empty", score: 0 };
  if (wordCount < minWords) {
    return { wordCount, band: "short", score: Math.round((wordCount / minWords) * 100) };
  }
  if (wordCount <= maxWords) return { wordCount, band: "target", score: 100 };

  // Each word over the limit costs 2 points, so a 90-word answer scores 40.
  const score = Math.max(0, 100 - (wordCount - maxWords) * 2);
  return { wordCount, band: "long", score };
}

/** Average brevity score across answers. Empty answers are skipped, not counted as 0. */
export function averageBrevityScore(texts: Array<string | null | undefined>): number | null {
  const scored = texts.map(scoreBrevity).filter((r) => r.band !== "empty");
  if (scored.length === 0) return null;
  return Math.round(scored.reduce((sum, r) => sum + r.score, 0) / scored.length);
}
