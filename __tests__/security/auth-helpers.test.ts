import type { SupabaseClient, User } from "@supabase/supabase-js";
import { safeCompare, isTokenExpired, findAuthUserByEmail } from "@/lib/security/auth-helpers";

function makeUser(id: string, email: string): User {
  return {
    id,
    email,
    app_metadata: {},
    user_metadata: {},
    aud: "authenticated",
    created_at: "2026-01-01T00:00:00.000Z",
  };
}

describe("safeCompare", () => {
  it("returns true for identical strings", () => {
    expect(safeCompare("abc123", "abc123")).toBe(true);
  });

  it("returns false for different strings of same or different lengths", () => {
    expect(safeCompare("abc123", "abc124")).toBe(false);
    expect(safeCompare("abc", "abcdef")).toBe(false);
    expect(safeCompare("", "a")).toBe(false);
  });
});

describe("isTokenExpired", () => {
  it("returns false for a future ISO timestamp", () => {
    const future = new Date(Date.now() + 60_000).toISOString();
    expect(isTokenExpired(future)).toBe(false);
  });

  it("returns true for a past ISO timestamp", () => {
    const past = new Date(Date.now() - 60_000).toISOString();
    expect(isTokenExpired(past)).toBe(true);
  });

  it("fails closed for invalid or missing expiry values", () => {
    expect(isTokenExpired("invalid-date")).toBe(true);
    expect(isTokenExpired("")).toBe(true);
    expect(isTokenExpired(null)).toBe(true);
    expect(isTokenExpired(undefined)).toBe(true);
    expect(isTokenExpired(Number.NaN)).toBe(true);
    expect(isTokenExpired({})).toBe(true);
  });
});

describe("findAuthUserByEmail", () => {
  it("uses indexed profiles lookup and getUserById on fast path", async () => {
    const expectedUser = makeUser("user-1", "ali@example.com");
    const listUsers = jest.fn();
    const getUserById = jest.fn().mockResolvedValue({
      data: { user: expectedUser },
      error: null,
    });
    const maybeSingle = jest.fn().mockResolvedValue({
      data: { id: "user-1" },
      error: null,
    });

    const mockSupabase = {
      from: jest.fn(() => ({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            maybeSingle,
          })),
        })),
      })),
      auth: {
        admin: {
          getUserById,
          listUsers,
        },
      },
    } as unknown as SupabaseClient;

    const result = await findAuthUserByEmail(mockSupabase, "  ALI@Example.com ");

    expect(result).toEqual({ user: expectedUser, error: null });
    expect(getUserById).toHaveBeenCalledWith("user-1");
    expect(listUsers).not.toHaveBeenCalled();
  });

  it("falls back to paginated listUsers when profiles has no match", async () => {
    const page1Users = Array.from({ length: 1000 }, (_, i) =>
      makeUser(`u-${i}`, `user${i}@example.com`)
    );
    const targetUser = makeUser("u-1001", "target@example.com");

    const listUsers = jest
      .fn()
      .mockResolvedValueOnce({ data: { users: page1Users }, error: null })
      .mockResolvedValueOnce({ data: { users: [targetUser] }, error: null });

    const mockSupabase = {
      from: jest.fn(() => ({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            maybeSingle: jest.fn().mockResolvedValue({ data: null, error: null }),
          })),
        })),
      })),
      auth: {
        admin: {
          getUserById: jest.fn(),
          listUsers,
        },
      },
    } as unknown as SupabaseClient;

    const result = await findAuthUserByEmail(mockSupabase, "TARGET@example.com");

    expect(result).toEqual({ user: targetUser, error: null });
    expect(listUsers).toHaveBeenCalledTimes(2);
    expect(listUsers).toHaveBeenNthCalledWith(1, { page: 1, perPage: 1000 });
    expect(listUsers).toHaveBeenNthCalledWith(2, { page: 2, perPage: 1000 });
  });

  it("returns error when paginated listUsers fails", async () => {
    const dbError = new Error("Auth service down");
    const listUsers = jest.fn().mockResolvedValue({
      data: { users: [] },
      error: dbError,
    });

    const mockSupabase = {
      from: jest.fn(() => ({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            maybeSingle: jest.fn().mockResolvedValue({ data: null, error: null }),
          })),
        })),
      })),
      auth: {
        admin: {
          getUserById: jest.fn(),
          listUsers,
        },
      },
    } as unknown as SupabaseClient;

    const result = await findAuthUserByEmail(mockSupabase, "user@example.com");

    expect(result).toEqual({ user: null, error: dbError });
  });
});
