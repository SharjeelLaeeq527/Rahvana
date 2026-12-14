/**
 * Dev tier bypass (lib/dev/devTierOverride.ts): the server only honours the
 * `rahvana_dev_tier` cookie when NEXT_PUBLIC_ENVIRONMENT=development (local +
 * staging). Everywhere else the real tier passes through unchanged.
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
  parseDevTier,
} from "@/lib/dev/devTierOverride";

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

describe("parseDevTier", () => {
  it("accepts only known tiers", () => {
    expect(parseDevTier("premium")).toBe("premium");
    expect(parseDevTier(" Executive ")).toBe("executive");
    expect(parseDevTier("pro")).toBeNull();
    expect(parseDevTier("admin")).toBeNull();
    expect(parseDevTier("")).toBeNull();
    expect(parseDevTier(undefined)).toBeNull();
  });
});

describe("applyDevTierOverride", () => {
  it("ignores the cookie on production", async () => {
    setEnv("production");
    cookieValue = "executive";
    expect(await getDevTierOverride()).toBeNull();
    expect(await applyDevTierOverride("free")).toBe("free");
  });

  it("uses the cookie tier on development (local + staging)", async () => {
    setEnv("development");
    cookieValue = "executive";
    expect(await applyDevTierOverride("free")).toBe("executive");
    cookieValue = "free";
    expect(await applyDevTierOverride("premium")).toBe("free");
  });

  it("keeps the real tier for a missing or invalid cookie", async () => {
    setEnv("development");
    expect(await applyDevTierOverride("premium")).toBe("premium");
    cookieValue = "superadmin";
    expect(await applyDevTierOverride("premium")).toBe("premium");
  });
});
