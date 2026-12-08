/**
 * F-4 routing foundation (docs/f4-implementation-tasks.md, sections 5 and 6).
 * Risk: an F-4 journey is seeded from another category's JSON, keyed under a wrong
 * journey_type, routed to the IR-1 journey, or labeled as another category, because the
 * category resolvers only knew IR-1 / IR-2 / IR-5.
 */

import fs from "fs";
import path from "path";
import { getBaseVisaCategory } from "@/lib/candidate/visaCategory";
import {
  hasJourneyConfig,
  journeyConfigKeyFor,
  journeyConfigPathFor,
} from "@/lib/journey/journeyConfig";
import {
  canonicalJourneyKey,
  journeyKeyForSlot,
  resolveCandidateJourneyKey,
  slotPool,
} from "@/lib/candidate/candidateKeys";
import { getJourneyHrefByType, ROUTES } from "@/lib/constants/routes";
import { F4_ENABLED } from "@/lib/feature-flags";
import { getVisaCategoryForRelation } from "@/lib/candidate/candidateSyncService";
import {
  getFriendlyJourneyName,
  journeyTypeToVisaCategory,
} from "@/lib/document-vault/journey-mapping";

/** Every spelling the app produces for F-4: data key, URL slug, DB keys, display forms. */
const F4_SPELLINGS = ["f4", "F4", "f-4", "F-4", "f4-journey", "f4_candidate2", "f4_candidate-2"];

describe("F-4 category resolution", () => {
  it.each(F4_SPELLINGS)("%s -> F-4", (s) => {
    expect(getBaseVisaCategory(s)).toBe("F-4");
  });

  it("does not disturb the F-1 student journey", () => {
    expect(getBaseVisaCategory("f1")).toBe("F-1 Student Visa");
  });

  it("is its own candidate pool", () => {
    expect(slotPool("F-4")).toBe("F-4");
    expect(slotPool("f4_candidate2")).toBe("F-4");
  });
});

describe("F-4 seeding config", () => {
  it.each(F4_SPELLINGS)("%s seeds from f-4.json", (s) => {
    expect(journeyConfigKeyFor(s)).toBe("f-4");
    expect(hasJourneyConfig(s)).toBe(true);
  });

  it("points at a chapters-schema file that exists", () => {
    const file = path.join(process.cwd(), journeyConfigPathFor("F-4"));
    expect(fs.existsSync(file)).toBe(true);
    const json = JSON.parse(fs.readFileSync(file, "utf8"));
    expect(json.journey_type).toBe("F4");
    expect(Array.isArray(json.chapters)).toBe(true);
  });
});

describe("F-4 journey keys", () => {
  it("uses f4 for sibling 1 and f4_candidateN after that", () => {
    expect(journeyKeyForSlot("F-4", 1)).toBe("f4");
    expect(journeyKeyForSlot("F-4", 2)).toBe("f4_candidate2");
  });

  it("the page's data key (f-4) resolves to the f4 row for an empty roster", () => {
    expect(resolveCandidateJourneyKey([], "f-4", null)).toBe("f4");
    expect(canonicalJourneyKey("f-4")).toBe("f4");
  });
});

describe("F-4 route", () => {
  it("is enabled outside production", () => {
    expect(F4_ENABLED).toBe(true);
  });

  it.each(F4_SPELLINGS)("%s routes to the F-4 journey, never IR-1", (s) => {
    expect(getJourneyHrefByType(s)).toBe(ROUTES.F4_JOURNEY);
  });

  it("leaves the other journeys where they were", () => {
    expect(getJourneyHrefByType("IR-1")).toBe(ROUTES.JOURNEY);
    expect(getJourneyHrefByType("IR-5")).toBe(ROUTES.IR5_JOURNEY);
    expect(getJourneyHrefByType("IR-2")).toBe(ROUTES.IR2_JOURNEY);
  });
});

describe("F-4 candidate relation", () => {
  it("a Sibling candidate belongs to the F-4 journey", () => {
    expect(getVisaCategoryForRelation("Sibling")).toBe("F-4");
  });
});

describe("F-4 vault labels", () => {
  it("names the journey and canonicalizes the vault category", () => {
    expect(getFriendlyJourneyName("f4")).toBe("F-4 Sibling Visa Journey");
    expect(journeyTypeToVisaCategory("f4_candidate2")).toBe("F-4");
  });
});

// Known gap, closed in section 7 (pricing / Stripe): journeyTypeForVisaCategory returns "IR1"
// for anything that is not IR-5 or IR-2, so an F-4 purchase would be treated as an IR-1 plan.
it.todo("F-4 Stripe plan ownership never resolves to IR1 (task doc section 7)");
