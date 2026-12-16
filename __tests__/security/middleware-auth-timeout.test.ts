/**
 * The middleware must never hang on Supabase Auth (Vercel answers a slow
 * middleware with 504 MIDDLEWARE_INVOCATION_TIMEOUT). getUserWithTimeout caps
 * the call and tells "Auth is down" apart from "signed out".
 */
import { AuthRetryableFetchError, AuthApiError } from "@supabase/supabase-js";
import {
  getUserWithTimeout,
  isCurrentSecuritySessionActive,
} from "@/lib/supabase/middleware";
import { getSecurityContext } from "@/lib/security/security-context";
import { assertActiveSession } from "@/lib/security/session-registry";

jest.mock("@/lib/security/security-context", () => ({
  getSecurityContext: jest.fn(),
}));
jest.mock("@/lib/security/session-registry", () => ({
  assertActiveSession: jest.fn(),
}));

type Client = Parameters<typeof getUserWithTimeout>[0];

function clientWith(getUser: () => Promise<unknown>): Client {
  return { auth: { getUser } } as unknown as Client;
}

describe("getUserWithTimeout", () => {
  afterEach(() => jest.useRealTimers());

  it("returns the user when Auth answers", async () => {
    const user = { id: "u1", email: "a@b.c" };
    const result = await getUserWithTimeout(
      clientWith(async () => ({ data: { user }, error: null }))
    );
    expect(result).toEqual({ unavailable: false, user });
  });

  it("treats a normal auth error (no / bad session) as signed out", async () => {
    const result = await getUserWithTimeout(
      clientWith(async () => ({
        data: { user: null },
        error: new AuthApiError("invalid JWT", 401, "bad_jwt"),
      }))
    );
    expect(result).toEqual({ unavailable: false, user: null });
  });

  it("reports unavailable on a network failure instead of signing the user out", async () => {
    const result = await getUserWithTimeout(
      clientWith(async () => ({
        data: { user: null },
        error: new AuthRetryableFetchError("fetch failed", 0),
      }))
    );
    expect(result.unavailable).toBe(true);
  });

  it("reports unavailable on a 5xx from Auth", async () => {
    const result = await getUserWithTimeout(
      clientWith(async () => ({
        data: { user: null },
        error: new AuthApiError("upstream error", 503, "unexpected_failure"),
      }))
    );
    expect(result.unavailable).toBe(true);
  });

  it("reports unavailable when getUser throws", async () => {
    const result = await getUserWithTimeout(
      clientWith(async () => {
        throw new Error("boom");
      })
    );
    expect(result).toEqual({ unavailable: true, reason: "boom" });
  });

  it("gives up after the timeout when Auth never answers", async () => {
    jest.useFakeTimers();
    const pending = getUserWithTimeout(clientWith(() => new Promise(() => {})));
    jest.advanceTimersByTime(5000);
    const result = await pending;
    expect(result.unavailable).toBe(true);
    if (result.unavailable) expect(result.reason).toMatch(/timeout/);
  });
});

describe("isCurrentSecuritySessionActive", () => {
  const user = { id: "user-1" } as never;
  const request = {} as never;
  const supabase = {} as never;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("rejects a revoked session", async () => {
    jest.mocked(getSecurityContext).mockResolvedValue({
      user,
      sessionId: "e67a4817-093f-4f90-86c0-17b9c68d78f1",
    } as never);
    jest.mocked(assertActiveSession).mockResolvedValue(false);

    await expect(
      isCurrentSecuritySessionActive(supabase, request, user)
    ).resolves.toBe(false);
    expect(assertActiveSession).toHaveBeenCalledWith(
      "user-1",
      "e67a4817-093f-4f90-86c0-17b9c68d78f1",
      expect.any(AbortSignal)
    );
  });

  it("keeps legacy sessions without a registry ID compatible", async () => {
    jest.mocked(getSecurityContext).mockResolvedValue({
      user,
      sessionId: null,
    } as never);

    await expect(
      isCurrentSecuritySessionActive(supabase, request, user)
    ).resolves.toBe(true);
    expect(assertActiveSession).not.toHaveBeenCalled();
  });

  it("fails closed when the registry check fails", async () => {
    jest.mocked(getSecurityContext).mockResolvedValue({
      user,
      sessionId: "e67a4817-093f-4f90-86c0-17b9c68d78f1",
    } as never);
    jest.mocked(assertActiveSession).mockRejectedValue(new Error("registry unavailable"));

    await expect(
      isCurrentSecuritySessionActive(supabase, request, user)
    ).rejects.toThrow("registry unavailable");
  });
});
