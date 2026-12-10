import crypto from "crypto";
import type { SupabaseClient, User } from "@supabase/supabase-js";

const LIST_USERS_PAGE_SIZE = 1000;

/**
 * Constant-time string comparison using SHA-256 digests to prevent timing attacks.
 */
export function safeCompare(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  if (hashA.length !== hashB.length) return false;
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Checks whether a token expiry value is missing, invalid, or in the past.
 * Fails closed: unparseable/invalid dates are treated as expired.
 */
export function isTokenExpired(expiry: unknown): boolean {
  if (typeof expiry !== "string" && typeof expiry !== "number" && !(expiry instanceof Date)) {
    return true;
  }

  const expiryDate = expiry instanceof Date ? expiry : new Date(expiry);
  const expiryMs = expiryDate.getTime();

  if (Number.isNaN(expiryMs)) {
    return true;
  }

  return Date.now() > expiryMs;
}

/**
 * Looks up a Supabase Auth user by email without loading all users into memory.
 * 1. Fast path: indexed lookup in `profiles` by email -> `auth.admin.getUserById`.
 * 2. Fallback: paginated `auth.admin.listUsers` scan so users without a profile row are still found.
 */
export async function findAuthUserByEmail(
  supabaseAdmin: SupabaseClient,
  rawEmail: string
): Promise<{ user: User | null; error: Error | null }> {
  const normalizedEmail = rawEmail.trim().toLowerCase();
  if (!normalizedEmail) {
    return { user: null, error: null };
  }

  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .eq("email", normalizedEmail)
    .maybeSingle();

  if (profile?.id) {
    const { data: userData, error: getUserError } =
      await supabaseAdmin.auth.admin.getUserById(profile.id);

    if (
      !getUserError &&
      userData?.user &&
      userData.user.email?.toLowerCase() === normalizedEmail
    ) {
      return { user: userData.user, error: null };
    }
  }

  let page = 1;
  while (true) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({
      page,
      perPage: LIST_USERS_PAGE_SIZE,
    });

    if (error) {
      return { user: null, error };
    }

    const users = data?.users ?? [];
    const matched = users.find((u) => u.email?.toLowerCase() === normalizedEmail);
    if (matched) {
      return { user: matched, error: null };
    }

    if (users.length < LIST_USERS_PAGE_SIZE) {
      break;
    }

    page += 1;
  }

  return { user: null, error: null };
}
