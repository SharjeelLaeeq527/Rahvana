/**
 * Per-journey dev tier bypass (lib/dev/devTierOverride.ts + lib/dev/devTierCookie.ts):
 * the server only honours the `rahvana_dev_tier` cookie when
 * NEXT_PUBLIC_ENVIRONMENT=development (local + staging), and only for the journey
 * (canonical journey key) the entry names. Everywhere else the real tier passes through unchanged.
 */
let cookieValue: string | undefined;
jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "rahvana_dev_tier" && cookieValue !== undefined ? { value: cookieValue } : undefined,
  }),
}));

import {
  applyDevTierOverride,
  getDevTierOverride,
  isDevTierBypassEnabled,
} from "@/lib/dev/devTierOverride";
import {
  devTierForJourney,
  parseDevTier,
  parseDevTierCookie,
  serializeDevTierCookie,
} from "@/lib/dev/devTierCookie";

const J1 = "ir1";
const J2 = "ir5_candidate2";
const ORIGINAL_ENV = process.env.NEXT_PUBLIC_ENVIRONMENT;

function setEnv(env: string | undefined) {
  if (env === undefined) delete process.env.NEXT_PUBLIC_ENVIRONMENT;
  else process.env.NEXT_PUBLIC_ENVIRONMENT = env;
}

beforeEach(() => {
  cookieValue = undefined;
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterAll(() => {
  setEnv(ORIGINAL_ENV);
});

describe("isDevTierBypassEnabled", () => {
  it.each([
    ["production", false],
    [undefined, false],
    ["staging", false],
    ["Development", false],
    ["development", true],
  ])("env=%s -> %s", (env, expected) => {
    setEnv(env);
    expect(isDevTierBypassEnabled()).toBe(expected);
  });
});

describe("cookie format", () => {
  it("accepts only known tiers", () => {
    expect(parseDevTier("premium")).toBe("premium");
    expect(parseDevTier(" Executive ")).toBe("executive");
    expect(parseDevTier("pro")).toBeNull();
    expect(parseDevTier("admin")).toBeNull();
    expect(parseDevTier(undefined)).toBeNull();
  });

  it("round-trips several journeys", () => {
    const raw = serializeDevTierCookie({ [J1]: "premium", [J2]: "executive" });
    expect(raw).toBe(`${J1}_premium.${J2}_executive`);
    expect(parseDevTierCookie(raw)).toEqual({ [J1]: "premium", [J2]: "executive" });
  });

  it("drops malformed entries", () => {
    const map = parseDevTierCookie(`${J1}_superadmin.not a key_premium._executive.premium.${J2}_basic`);
    expect(map).toEqual({ [J2]: "basic" });
  });

  it("matches any stored form of the same journey, never another candidate", () => {
    const map = { [J1]: "basic" as const, [J2]: "premium" as const };
    expect(devTierForJourney(map, "IR1")).toBe("basic");
    expect(devTierForJourney(map, "ir-1")).toBe("basic");
    expect(devTierForJourney(map, "ir5_candidate-2")).toBe("premium");
    expect(devTierForJourney(map, "ir5")).toBeNull();
    expect(devTierForJourney(map, null)).toBeNull();
  });
});

describe("applyDevTierOverride", () => {
  it("ignores the cookie on production", async () => {
    setEnv("production");
    cookieValue = `${J1}_executive`;
    expect(await getDevTierOverride(J1)).toBeNull();
    expect(await applyDevTierOverride("free", J1)).toBe("free");
  });

  it("applies only to the journey the entry names", async () => {
    // journey_type as stored on a DB row: "IR1" and "ir1" are the same journey
    setEnv("development");
    cookieValue = `${J1}_executive`;
    expect(await applyDevTierOverride("free", J1)).toBe("executive");
    expect(await applyDevTierOverride("free", "IR1")).toBe("executive");
    expect(await applyDevTierOverride("basic", J2)).toBe("basic");
    expect(await applyDevTierOverride("basic", null)).toBe("basic");
  });

  it("can lower a journey's tier for testing", async () => {
    setEnv("development");
    cookieValue = `${J1}_free`;
    expect(await applyDevTierOverride("premium", J1)).toBe("free");
  });

  it("keeps the real tier with no or an invalid cookie", async () => {
    setEnv("development");
    expect(await applyDevTierOverride("premium", J1)).toBe("premium");
    cookieValue = `${J1}_superadmin`;
    expect(await applyDevTierOverride("premium", J1)).toBe("premium");
  });
});
