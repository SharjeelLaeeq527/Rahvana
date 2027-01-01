/**
 * F-1 Chapter 3 configuration (docs/rahvana-f1-implementation.md, Phase 2).
 *
 * Checks the chapters-schema F-1 journey the same way the other categories are checked:
 * schema shape, strict step order inside the chapter, step types the renderer knows, icons
 * the checklist can draw, the three outcome paths, plain-ASCII copy, and the seeding /
 * routing keys that let the journey load from data/visa-category/f-1.json.
 */

import fs from "fs";
import path from "path";
import f1 from "@/data/visa-category/f-1.json";
import { getBaseVisaCategory } from "@/lib/candidate/visaCategory";
import {
  hasJourneyConfig,
  journeyConfigKeyFor,
  journeyConfigPathFor,
} from "@/lib/journey/journeyConfig";

interface GatheringItem {
  id: string;
  icon: string;
}

interface F1Step {
  step_key: string;
  step_number: number;
  step_type: string;
  step_description: string;
  dependencies: string[];
  guide_data?: { title: string; guide_steps: unknown[] };
  tool_data?: {
    type: string;
    doc_gathering?: { groups: Array<{ items: GatheringItem[] }> };
    outcomes?: Array<{ id: string; description: string }>;
  };
}

interface F1Journey {
  journey_type: string;
  stages?: unknown;
  content_review: { status: string; notes: string };
  chapters: Array<{ chapter_key: string; chapter_number: number; display_order: number; steps: F1Step[] }>;
}

const journey = f1 as unknown as F1Journey;
const chapters = journey.chapters;
const chapter3 = chapters.find((c) => c.chapter_key === "chapter_3")!;
const steps: F1Step[] = chapter3.steps;

const KNOWN_STEP_TYPES = ["guide", "tool"];
const KNOWN_TOOL_TYPES = ["gathering_checklist", "interview_prep", "interview_outcome"];

/** Icon names StepIcon.tsx can draw (its `case "..."` labels). */
const STEP_ICON_NAMES = (() => {
  const src = fs.readFileSync(
    path.join(process.cwd(), "app/components/journey-engine/StepIcon.tsx"),
    "utf8"
  );
  return new Set([...src.matchAll(/case "([a-z0-9-]+)"/g)].map((m) => m[1]));
})();

describe("F-1 journey schema", () => {
  it("is a chapters-schema journey (renders in the engine, not the legacy stages Wizard)", () => {
    // The page router sends any journey with a chapters array to the engine, and ignores `stages`.
    // The legacy `stages` block stays until Chapter 1 is migrated (owned by another developer).
    expect(Array.isArray(journey.chapters)).toBe(true);
    expect(journey.journey_type).toBe("F1");
  });

  it("has Chapter 3 as its chapter_number 3 and display order", () => {
    expect(chapter3.chapter_number).toBe(3);
    expect(chapter3.display_order).toBe(3);
  });

  it("has unique step keys and step numbers that rise by one", () => {
    const keys = steps.map((s) => s.step_key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(steps.map((s) => s.step_number)).toEqual(steps.map((_, i) => i + 1));
  });

  it("uses F-1 specific step keys so IR-1/IR-5/F-4 hardcoded keys never attach to it", () => {
    for (const s of steps) {
      expect(s.step_key).toMatch(/^step_3_f1_[a-z0-9_]+$/);
    }
  });

  it("only depends on earlier steps in the same chapter (no cross-chapter keys yet)", () => {
    steps.forEach((s, i) => {
      for (const dep of s.dependencies as string[]) {
        const at = steps.findIndex((x) => x.step_key === dep);
        expect([s.step_key, at >= 0 && at < i]).toEqual([s.step_key, true]);
      }
    });
  });

  it("uses only step types the renderer knows, with its data block present", () => {
    for (const s of steps) {
      expect(KNOWN_STEP_TYPES).toContain(s.step_type);
      if (s.step_type === "guide") {
        expect(typeof s.guide_data?.title).toBe("string");
        expect(Array.isArray(s.guide_data?.guide_steps)).toBe(true);
      } else {
        expect(KNOWN_TOOL_TYPES).toContain(s.tool_data?.type);
      }
    }
  });

  it("gives every checklist item a unique id and a drawable icon", () => {
    const ids: string[] = [];
    for (const s of steps.filter((x) => x.tool_data?.type === "gathering_checklist")) {
      for (const group of s.tool_data!.doc_gathering!.groups) {
        for (const item of group.items) {
          ids.push(item.id);
          expect([item.id, STEP_ICON_NAMES.has(item.icon)]).toEqual([item.id, true]);
        }
      }
    }
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("offers the three outcome paths from the doc, with no congressional-inquiry card", () => {
    const outcome = steps.find((s) => s.tool_data?.type === "interview_outcome")!;
    expect(outcome.tool_data!.outcomes!.map((o) => o.id)).toEqual(["approved", "221g", "refused"]);
    expect(JSON.stringify(f1)).not.toMatch(/congress/i);
  });

  it("explains INA 214(b) on the refusal path", () => {
    const outcome = steps.find((s) => s.tool_data?.type === "interview_outcome")!;
    const refused = outcome.tool_data!.outcomes!.find((o) => o.id === "refused")!;
    expect(refused.description).toMatch(/214\(b\)/);
    expect(refused.description).toMatch(/reapply/i);
  });

  it("states that interview waivers are not available for F-1", () => {
    const booking = steps.find((s) => s.step_key === "step_3_f1_booking")!;
    expect(booking.step_description).toMatch(/waivers? (are )?not available/i);
  });

  it("is marked pending fact check, with the verify-before-launch list in its notes", () => {
    expect(journey.content_review.status).toBe("pending_fact_check");
    expect(journey.content_review.notes).toMatch(/Visa Integrity Fee/);
    expect(journey.content_review.notes).toMatch(/polio/i);
  });

  it("keeps all user-facing copy plain ASCII (CLAUDE.md rule)", () => {
    // Scoped to Chapter 3 only: Chapter 2 (another developer) carries Urdu i18n text on purpose.
    const ch3 = JSON.stringify(journey.chapters.filter((c) => c.chapter_key === "chapter_3"));
    const bad = [...ch3].filter((ch) => ch.charCodeAt(0) > 127);
    expect(bad).toEqual([]);
  });
});

describe("F-1 seeding and routing keys", () => {
  it.each(["F1", "f1", "F-1", "F-1 Student Visa"])("%s resolves to the F-1 category", (s) => {
    expect(getBaseVisaCategory(s)).toBe("F-1 Student Visa");
  });

  it.each(["F1", "f1", "F-1", "F-1 Student Visa"])("%s seeds from f-1.json", (s) => {
    expect(hasJourneyConfig(s)).toBe(true);
    expect(journeyConfigKeyFor(s)).toBe("f-1");
  });

  it("points at the chapters-schema file with the matching journey_type", () => {
    const file = path.join(process.cwd(), journeyConfigPathFor("F1"));
    expect(fs.existsSync(file)).toBe(true);
    const json = JSON.parse(fs.readFileSync(file, "utf8"));
    expect(json.journey_type).toBe("F1");
    expect(Array.isArray(json.chapters)).toBe(true);
  });
});

describe("F-1 Chapter 3 official references", () => {
  it("polio departure step cites the official Pakistan polio page and says it is not a U.S. visa rule", () => {
    const polio = steps.find((s) => s.step_key === "step_3_f1_polio")!;
    const citations = (polio.guide_data as unknown as { citations: Array<{ link: string }> }).citations;
    expect(citations.map((c) => c.link)).toContain(
      "https://www.poliofreepakistan.gov.pk/certificate/vaccination-certificate"
    );
    expect(JSON.stringify(polio.guide_data)).toMatch(/not a U\.S\. visa requirement/);
  });

  it("the polio step comes before the flight checklist", () => {
    const keys = steps.map((s) => s.step_key);
    expect(keys.indexOf("step_3_f1_polio")).toBeLessThan(keys.indexOf("step_3_f1_flight_prep"));
  });
});
