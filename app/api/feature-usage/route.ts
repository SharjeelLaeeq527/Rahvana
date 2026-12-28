import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { E, msg } from "@/lib/errors";
import { checkFeatureUsage, type FeatureUsageResult } from "@/lib/usage/checkFeatureUsage";
import { consumeFeatureCredit } from "@/lib/usage/consumeFeatureCredit";
import { type PlanTier, normalizePlanTier } from "@/lib/entitlements/config";
import { getEffectiveEntitlement } from "@/lib/entitlements/helpers";
import { resolveUsageTier } from "@/lib/usage/resolveUsageTier";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  getPhotoBoothPack,
  spendPhotoBoothPhoto,
  type PhotoBoothPack,
} from "@/lib/wallet/photoBoothPack";
import { requireActiveSession } from "@/lib/security/session-guard";

// The tier is always resolved server-side (lib/usage/resolveUsageTier.ts). A
// `tier` sent by the client is ignored: it used to be trusted, which let any
// user claim Executive and skip usage limits.

// `feature` must be a real string: an array like ["photo_booth"] still matches the
// entitlement table (JS turns it into the same key) but is counted under another
// feature_usage key, which would start a fresh limit. The ids are only type-checked:
// journeyId may be a slug ("ir1-journey") and candidateId is "candidate-N".
const usageRequestSchema = z.object({
  feature: z.string().trim().min(1),
  scope: z.string().nullish(),
  journeyId: z.string().nullish(),
  journeyCategory: z.string().nullish(),
  candidateId: z.string().nullish(),
});
type UsageRequest = z.infer<typeof usageRequestSchema>;

type UsageContext = {
  userId: string;
  tier: PlanTier;
  walletPack: boolean;
  purchasedAddons: string[];
};

const badRequest = () =>
  NextResponse.json({ success: false, message: "Invalid request" }, { status: 400 });

function serverError(where: string, error: unknown) {
  console.error(`${where} /feature-usage error:`, error);
  return NextResponse.json(
    { success: false, message: msg(E.AUTH_UNEXPECTED_ERROR) },
    { status: 500 }
  );
}

/** Tier, add-ons and pool type for this request. Same rules for GET and POST. */
async function resolveContext(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  input: UsageRequest
): Promise<{ ok: true; context: UsageContext } | { ok: false; response: NextResponse }> {
  const { data: profile, error } = await supabase
    .from("user_profiles")
    .select("subscription_tier, profile_details")
    .eq("id", userId)
    .maybeSingle();
  // A failed read is an error, never "free with no add-ons". A user with no
  // profile row yet really is free.
  if (error) throw error;

  const rawAddons: unknown = profile?.profile_details?.purchased_addons;
  const purchasedAddons = Array.isArray(rawAddons)
    ? rawAddons.filter((a: unknown): a is string => typeof a === "string")
    : [];

  const resolved = await resolveUsageTier(
    supabase,
    userId,
    input.feature,
    normalizePlanTier(profile?.subscription_tier),
    purchasedAddons,
    input
  );
  if (!resolved.ok) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: resolved.message },
        { status: resolved.status }
      ),
    };
  }
  return {
    ok: true,
    context: { userId, tier: resolved.tier, walletPack: resolved.walletPack, purchasedAddons },
  };
}

/** Standalone Photo Booth totals: credit packs plus any legacy add-on pool. */
function combinePhotoPools(pack: PhotoBoothPack, legacy: FeatureUsageResult) {
  return {
    used: pack.used + (legacy.used ?? 0),
    limit: pack.limit + (legacy.limit ?? 0),
    remaining: pack.remaining + (legacy.remaining ?? 0),
  };
}

// GET /api/feature-usage?feature=xyz - Check feature usage for the authenticated user
export async function GET(request: Request) {
  try {
    const supabase = await createClient();

    const sessionGuard = await requireActiveSession(supabase, request);
    if (!sessionGuard.ok) return sessionGuard.response;

    const { searchParams } = new URL(request.url);
    const feature = searchParams.get("feature")?.trim();
    if (!feature) {
      return NextResponse.json(
        { success: false, message: msg(E.CASE_DATA_JOURNEY_ID_REQUIRED, { fields: "[feature]" }) },
        { status: 400 }
      );
    }

    const resolved = await resolveContext(supabase, sessionGuard.context.user.id, {
      feature,
      scope: searchParams.get("scope"),
      journeyId: searchParams.get("journeyId"),
      journeyCategory: searchParams.get("journeyCategory"),
      candidateId: searchParams.get("candidateId"),
    });
    if (!resolved.ok) return resolved.response;
    const { userId, tier, walletPack, purchasedAddons } = resolved.context;

    let usage = await checkFeatureUsage(userId, feature, tier, purchasedAddons);
    if (walletPack) {
      const totals = combinePhotoPools(await getPhotoBoothPack(supabaseAdmin, userId), usage);
      usage = { allowed: totals.remaining > 0, ...totals };
    }

    return NextResponse.json({ success: true, data: { feature, usage } });
  } catch (error) {
    return serverError("GET", error);
  }
}

// POST /api/feature-usage - Increment feature usage for the authenticated user
export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const sessionGuard = await requireActiveSession(supabase, request);
    if (!sessionGuard.ok) return sessionGuard.response;

    const parsed = usageRequestSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return badRequest();
    const { feature } = parsed.data;

    const resolved = await resolveContext(supabase, sessionGuard.context.user.id, parsed.data);
    if (!resolved.ok) return resolved.response;
    const { userId, tier, walletPack, purchasedAddons } = resolved.context;

    // Standalone Photo Booth: spend a photo bought with credits first, then one
    // from the legacy add-on pool (if any). Standalone never has a plan tier, so
    // there is no unlimited access to consider here.
    if (walletPack) {
      // Read before spending, so a failed read can never cost a photo.
      let legacy = await checkFeatureUsage(userId, feature, tier, purchasedAddons);
      const pack = await spendPhotoBoothPhoto(supabaseAdmin, userId);
      let allowed = pack.allowed;

      if (!allowed) {
        const spent = await consumeFeatureCredit(
          supabaseAdmin,
          userId,
          feature,
          tier,
          purchasedAddons
        );
        if (spent.ok && !spent.unlimited) {
          allowed = true;
          legacy = { ...legacy, used: (legacy.used ?? 0) + 1, remaining: spent.remaining };
        } else if (!spent.ok && spent.reason === "rpc_failed") {
          return serverError("POST", spent.reason);
        }
      }

      return NextResponse.json({ success: true, allowed, ...combinePhotoPools(pack, legacy) });
    }

    const entitlement = getEffectiveEntitlement(feature, tier, purchasedAddons);

    if (entitlement.state === "locked_upgrade" || entitlement.state === "executive_only") {
      return NextResponse.json(
        {
          success: false,
          message: "Upgrade required",
          upgradeTarget: entitlement.upgradeTarget,
        },
        { status: 403 }
      );
    }

    if (entitlement.state === "locked_buy") {
      return NextResponse.json(
        {
          success: false,
          message: "Available as add-on",
          addon: entitlement.addon,
        },
        { status: 403 }
      );
    }

    // Plan credits first, then purchased add-on credits (consumeFeatureCredit).
    const spent = await consumeFeatureCredit(supabaseAdmin, userId, feature, tier, purchasedAddons);

    if (spent.ok && spent.unlimited) {
      return NextResponse.json({ success: true, allowed: true, unlimited: true });
    }
    if (!spent.ok && spent.reason === "rpc_failed") {
      return serverError("POST", spent.reason);
    }
    if (!spent.ok && spent.reason === "not_included") {
      return NextResponse.json(
        { success: false, message: "Unhandled entitlement state" },
        { status: 400 }
      );
    }

    // Report the combined pools. The use is already spent, so a failed read must
    // not turn the answer into an error.
    const usage = await checkFeatureUsage(userId, feature, tier, purchasedAddons).catch((error) => {
      console.error("POST /feature-usage: usage read after spending failed:", error);
      return null;
    });
    return NextResponse.json({
      success: true,
      allowed: spent.ok,
      used: usage?.used,
      limit: usage?.limit ?? entitlement.limit,
      remaining: spent.ok ? (usage?.remaining ?? spent.remaining) : 0,
    });
  } catch (error) {
    return serverError("POST", error);
  }
}
