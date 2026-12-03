import { NextRequest, NextResponse } from "next/server";
import { caseDataService } from "@/lib/journey/service";
import * as db from "@/lib/journey/data-access";
import type { CaseDataUpdate } from "@/lib/journey/types";
import { normalizeError, E } from "@/lib/errors";
import { SERVER_OWNED_CASE_DATA_KEYS } from "@/lib/journey/applicantDataKeys";

// GET /api/case_data/[journeyId]/[dataKey] - Retrieve single case data
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ journeyId: string; dataKey: string }> }
) {
  try {
    const { journeyId, dataKey } = await params;

    const result = await caseDataService.getCaseData(journeyId, dataKey);

    return NextResponse.json({ success: true, data: result }, { status: 200 });
  } catch (error) {
    console.error(`Error in GET /api/case-data/[journeyId]/[dataKey]:`, error);
    const norm = normalizeError(error, E.CASE_DATA_NOT_FOUND);
    return NextResponse.json(
      {
        success: false,
        error: norm.message,
      },
      { status: norm.code === E.CASE_DATA_NOT_FOUND ? 404 : 500 }
    );
  }
}

// PATCH /api/case_data/[journeyId]/[dataKey] - Update or create single case data
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ journeyId: string; dataKey: string }> }
) {
  try {
    const { journeyId, dataKey } = await params;

    if (SERVER_OWNED_CASE_DATA_KEYS.has(dataKey)) {
      return NextResponse.json(
        {
          success: false,
          error: `This key is managed by the server: ${dataKey}`,
        },
        { status: 400 }
      );
    }

    const updates: CaseDataUpdate = await request.json();

    // Use upsert to handle both create and update cases
    const result = await db.upsertCaseDataDB(journeyId, dataKey, {
      data_key: dataKey,
      data_value: updates.data_value,
      data_type: updates.data_type,
      label: updates.label,
      description: updates.description,
      source: updates.source,
      source_reference: updates.source_reference,
      is_verified: updates.is_verified,
    });

    return NextResponse.json(
      { success: true, data: { ...result, is_editable: true } },
      { status: 200 }
    );
  } catch (error) {
    console.error(`Error in PATCH /api/case-data/[journeyId]/[dataKey]:`, error);
    const norm = normalizeError(error, E.CASE_DATA_NOT_FOUND);
    return NextResponse.json(
      {
        success: false,
        error: norm.message,
      },
      { status: norm.code === E.CASE_DATA_NOT_FOUND ? 404 : 500 }
    );
  }
}

// DELETE /api/case_data/[journeyId]/[dataKey] - Delete single case data
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ journeyId: string; dataKey: string }> }
) {
  try {
    const { journeyId, dataKey } = await params;

    if (SERVER_OWNED_CASE_DATA_KEYS.has(dataKey)) {
      return NextResponse.json(
        {
          success: false,
          error: `This key is managed by the server: ${dataKey}`,
        },
        { status: 400 }
      );
    }

    await caseDataService.deleteCaseData(journeyId, dataKey);

    return NextResponse.json(
      {
        success: true,
        data: {
          deleted_key: dataKey,
          message: "Case data deleted successfully",
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(`Error in DELETE /api/case-data/[journeyId]/[dataKey]:`, error);
    const norm = normalizeError(error, E.CASE_DATA_NOT_FOUND);
    return NextResponse.json(
      {
        success: false,
        error: norm.message,
      },
      { status: norm.code === E.CASE_DATA_NOT_FOUND ? 404 : 500 }
    );
  }
}
