/**
 * GET /api/journeys/[journeyId]/feature-access
 *
 * Returns feature access decisions for a journey based on:
 * - User's plan tier
 * - Journey's case data progress
 *
 * This is the backend enforcer. The frontend consumes these decisions
 * to show/hide/lock features.
 */

import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { PlanTier } from "@/lib/entitlements/config";
import {
  getRequiredCaseDataKeys,
} from "@/lib/journey/featureAccessRules";
import { evaluateMultipleFeatures } from "@/lib/journey/featureAccessEvaluator";
import {
  getJourneyAppGroups,
  TOOL_FEATURE_MAP,
} from "@/lib/constants/journey-app-groups";

type RouteParams = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const { id: journeyId } = await params;

    // Create authenticated Supabase client
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          },
        },
      }
    );

    // 1. Verify authentication
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Verify journey ownership
    const { data: journey, error: journeyError } = await supabase
      .from("journeys")
      .select("user_id, subscription_tier, journey_type")
      .eq("id", journeyId)
      .single();

    if (journeyError) {
      if (journeyError.code !== "PGRST116") {
        console.error("Error fetching journey for feature access:", journeyError);
        return NextResponse.json(
          { error: "Failed to fetch journey" },
          { status: 500 }
        );
      }

      return NextResponse.json(
        { error: "Journey not found" },
        { status: 404 }
      );
    }

    if (!journey) {
      return NextResponse.json(
        { error: "Journey not found" },
        { status: 404 }
      );
    }

    if (journey.user_id !== user.id) {
      return NextResponse.json(
        { error: "Access denied to this journey" },
        { status: 403 }
      );
    }

    // 3. Get required case data keys
    const requiredKeys = getRequiredCaseDataKeys();

    // 4. Fetch case data only for required keys
    let caseDataMap: Record<string, unknown> = {};

    if (requiredKeys.length > 0) {
      const { data: caseDataRows, error: caseDataError } = await supabase
        .from("case_data")
        .select("data_key, data_value, data_type")
        .eq("journey_id", journeyId)
        .in("data_key", requiredKeys);

      if (caseDataError) {
        console.error("Error fetching case data:", caseDataError);
      } else if (caseDataRows) {
        // Deserialize case data values according to their type
        caseDataRows.forEach((row) => {
          try {
            const value = JSON.parse(row.data_value as string);
            caseDataMap[row.data_key] = value;
          } catch {
            // If JSON parsing fails, store as-is
            caseDataMap[row.data_key] = row.data_value;
          }
        });
      }
    }

    // 5. Get all feature keys from app groups for this visa category
    const appGroups = getJourneyAppGroups(journey.journey_type);
    const allFeatureKeys = new Set<string>();

    appGroups.forEach((group) => {
      group.items?.forEach((item) => {
        const featureKey = TOOL_FEATURE_MAP[item.componentKey];
        if (featureKey) {
          allFeatureKeys.add(featureKey);
        }
      });
    });

    // 6. Evaluate access for all features
    const userTier = (journey.subscription_tier || "free") as PlanTier;
    const accessResults = evaluateMultipleFeatures(
      Array.from(allFeatureKeys),
      userTier,
      caseDataMap
    );

    // 7. Return results
    return NextResponse.json({
      success: true,
      journeyId,
      userTier,
      features: accessResults,
    });
  } catch (error) {
    console.error("Feature access API error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
