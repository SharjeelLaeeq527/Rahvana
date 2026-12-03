import { NextRequest, NextResponse } from "next/server";
import { evaluateF4Bulletin } from "@/lib/visa-checker/f4Bulletin";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const priorityDate = searchParams.get("priorityDate");
    const country = searchParams.get("country") || "Pakistan";

    const evaluation = evaluateF4Bulletin({ priorityDate, country });
    return NextResponse.json(evaluation);
  } catch (error) {
    console.error("[api/visa-bulletin/f4] Failed to evaluate F-4 bulletin:", error);
    return NextResponse.json(
      { error: "Unable to load Visa Bulletin data." },
      { status: 500 }
    );
  }
}
