import { NextRequest, NextResponse } from "next/server";
import { convertPkrToUsd } from "@/lib/currency/twelveData";

export const runtime = "nodejs";

/**
 * GET /api/currency/convert
 * Query params:
 *   - amount: number (PKR amount to convert)
 * 
 * Returns:
 *   {
 *     convertedAmountUsd: number,
 *     exchangeRatePkrPerUsd: number,
 *     effectiveAt: string (ISO date)
 *   }
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const amountStr = searchParams.get("amount");

    if (!amountStr) {
      return NextResponse.json(
        { error: "Missing 'amount' query parameter" },
        { status: 400 }
      );
    }

    const amount = parseFloat(amountStr);
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: "Invalid amount: must be a positive number" },
        { status: 400 }
      );
    }

    const result = await convertPkrToUsd(amount);

    return NextResponse.json(result, {
      status: 200,
      headers: {
        "Cache-Control": "public, max-age=60", // Cache for 1 minute
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    
    // Handle specific errors
    if (message === "MISSING_API_KEY") {
      return NextResponse.json(
        { error: "API configuration error" },
        { status: 500 }
      );
    }

    if (message.startsWith("API_ERROR")) {
      return NextResponse.json(
        { error: "Failed to fetch exchange rate from provider" },
        { status: 502 }
      );
    }

    return NextResponse.json(
      { error: "Currency conversion failed", details: message },
      { status: 500 }
    );
  }
}
