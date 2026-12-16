import type { SupabaseClient } from "@supabase/supabase-js";
import {
  requireActiveSession,
  requireActiveSessionForRequest,
} from "@/lib/security/session-guard";
import { getSecurityContext } from "@/lib/security/security-context";
import { assertActiveSession } from "@/lib/security/session-registry";
import { createClient } from "@/lib/supabase/server";

jest.mock("@/lib/supabase/server", () => ({ createClient: jest.fn() }));
jest.mock("@/lib/security/security-context", () => ({ getSecurityContext: jest.fn() }));
jest.mock("@/lib/security/session-registry", () => ({ assertActiveSession: jest.fn() }));

const request = new Request("https://rahvana.test/api/private");
const context = {
  user: { id: "user-1" },
  sessionId: "e67a4817-093f-4f90-86c0-17b9c68d78f1",
} as never;
const supabase = {} as SupabaseClient;

describe("active-session route guard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(getSecurityContext).mockResolvedValue(context);
    jest.mocked(assertActiveSession).mockResolvedValue(true);
    jest.mocked(createClient).mockResolvedValue(supabase);
  });

  it("allows an authenticated session when the registry confirms it is active", async () => {
    const result = await requireActiveSession(supabase, request);

    expect(result).toEqual({ ok: true, context });
    expect(assertActiveSession).toHaveBeenCalledWith(
      "user-1",
      "e67a4817-093f-4f90-86c0-17b9c68d78f1"
    );
  });

  it("rejects a revoked session", async () => {
    jest.mocked(assertActiveSession).mockResolvedValue(false);

    const result = await requireActiveSession(supabase, request);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(401);
      await expect(result.response.json()).resolves.toEqual({
        error: "Session revoked.",
        code: "SESSION_REVOKED",
      });
    }
  });

  it("fails closed with 503 when registry validation fails", async () => {
    jest.mocked(assertActiveSession).mockRejectedValue(new Error("registry unavailable"));

    const result = await requireActiveSession(supabase, request);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(503);
      await expect(result.response.json()).resolves.toEqual({
        error: "Unable to verify session.",
        code: "SESSION_VALIDATION_UNAVAILABLE",
      });
    }
  });

  it("rejects unauthenticated requests without consulting the registry", async () => {
    jest.mocked(getSecurityContext).mockResolvedValue(null);

    const result = await requireActiveSession(supabase, request);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.response.status).toBe(401);
    expect(assertActiveSession).not.toHaveBeenCalled();
  });

  it("returns 503 if the auth client cannot be created", async () => {
    jest.mocked(createClient).mockRejectedValue(new Error("client unavailable"));

    const result = await requireActiveSessionForRequest(request);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(503);
      await expect(result.response.json()).resolves.toMatchObject({
        code: "SESSION_VALIDATION_UNAVAILABLE",
      });
    }
  });
});
