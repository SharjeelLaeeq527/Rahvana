import type { SupabaseClient } from "@supabase/supabase-js";
import { GET } from "@/app/api/auth/callback/route";
import { createSecurityAdmin } from "@/lib/security/security-admin";
import { getSecurityContext } from "@/lib/security/security-context";
import { createClient } from "@/lib/supabase/server";

jest.mock("@/lib/supabase/server", () => ({ createClient: jest.fn() }));
jest.mock("@/lib/security/security-admin", () => ({ createSecurityAdmin: jest.fn() }));
jest.mock("@/lib/security/security-context", () => ({ getSecurityContext: jest.fn() }));
jest.mock("@/lib/security/staging-access", () => ({
  isStagingEmailAllowed: jest.fn(() => true),
}));

const user = {
  id: "user-1",
  email: "user@example.com",
  user_metadata: { full_name: "Test User" },
};
const mockUpsert = jest.fn();
const mockRpc = jest.fn();
const mockAuth = {
  exchangeCodeForSession: jest.fn(),
  getUser: jest.fn(),
  signOut: jest.fn(),
};
const mockSupabase = {
  auth: mockAuth,
  from: jest.fn(() => ({ upsert: mockUpsert })),
} as unknown as SupabaseClient;

describe("Google OAuth callback session registration", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(createClient).mockResolvedValue(mockSupabase);
    jest.mocked(createSecurityAdmin).mockReturnValue({ rpc: mockRpc } as never);
    jest.mocked(getSecurityContext).mockResolvedValue({
      user,
      sessionId: "e67a4817-093f-4f90-86c0-17b9c68d78f1",
      device: { deviceName: "Windows", browser: "Chrome" },
    } as never);
    mockAuth.exchangeCodeForSession.mockResolvedValue({ error: null });
    mockAuth.getUser.mockResolvedValue({ data: { user }, error: null });
    mockRpc.mockResolvedValue({ data: "session-record-1", error: null });
    mockUpsert.mockResolvedValue({ error: null });
  });

  it("registers the OAuth session and its login activity without app MFA", async () => {
    const response = await GET(
      new Request("https://rahvana.test/api/auth/callback?code=oauth-code&next=%2Fdashboard")
    );

    expect(mockRpc).toHaveBeenCalledWith("register_security_session", {
      p_user_id: user.id,
      p_session_id: "e67a4817-093f-4f90-86c0-17b9c68d78f1",
      p_device_name: "Windows",
      p_browser: "Chrome",
    });
    expect(mockSupabase.from).toHaveBeenCalledWith("profiles");
    expect(mockRpc.mock.invocationCallOrder[0]).toBeLessThan(
      mockUpsert.mock.invocationCallOrder[0]
    );
    expect(response.headers.get("location")).toBe("https://rahvana.test/dashboard");
    expect(mockAuth.signOut).not.toHaveBeenCalled();
  });

  it("signs out locally and redirects to an error if session registration fails", async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: "registry unavailable" } });

    const response = await GET(
      new Request("https://rahvana.test/api/auth/callback?code=oauth-code")
    );

    expect(mockAuth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(response.headers.get("location")).toBe(
      "https://rahvana.test/login?error=auth_callback_error"
    );
    expect(mockSupabase.from).not.toHaveBeenCalled();
  });
});
