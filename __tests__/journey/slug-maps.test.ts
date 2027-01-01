/**
 * The journey page and JourneyEnvironmentContext each map URL slugs to a data key. A slug missing
 * from the context map does not fail loudly: tools that check the data key just disappear
 * (the F-1 start date timeline did, when the F-1 URL became /visa-category/f1-journey).
 */

import fs from "fs";
import path from "path";
import { SLUG_TO_DATA_KEY } from "@/app/context/JourneyEnvironmentContext";
import { ROUTES } from "@/lib/constants/routes";

const page = fs.readFileSync(
  path.join(process.cwd(), "app/(tools)/(visa)/visa-category/[visa-journey]/page.tsx"),
  "utf8"
);
const block = /JOURNEY_SLUG_TO_DATA_KEY[^=]*=\s*\{([\s\S]*?)\}/.exec(page)?.[1] ?? "";
const pageMap = [...block.matchAll(/^\s*"?([\w-]+)"?:\s*"([\w-]+)"/gm)].map((m) => [m[1], m[2]]);

describe("journey slug maps", () => {
  it("reads the page map", () => {
    expect(pageMap.length).toBeGreaterThanOrEqual(5);
  });

  it.each(pageMap)("context resolves %s to %s like the page does", (slug, key) => {
    expect(SLUG_TO_DATA_KEY[slug] ?? slug).toBe(key);
  });

  it("resolves the real F-1 journey URL to f-1", () => {
    expect(SLUG_TO_DATA_KEY[ROUTES.F1_JOURNEY.split("/").pop()!]).toBe("f-1");
  });
});
