import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { E, msg } from "@/lib/errors";
import { readValidatedDocumentUpload } from "@/lib/document-ocr/uploadRequest";
import { parsePassportText, runOcrSpace } from "@/lib/document-ocr/passportExtraction";

export const runtime = "nodejs";
export const maxDuration = 60;

const DOCUMENT_TYPE = "pakistani_passport";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      return NextResponse.json({ error: msg(E.AUTH_UNAUTHORIZED) }, { status: 401 });
    }

    const upload = await readValidatedDocumentUpload(request);
    if (!upload.ok) {
      return NextResponse.json({ error: upload.error }, { status: upload.status });
    }

    const ocr = await runOcrSpace(upload.file);
    const parsed = parsePassportText(ocr.rawText, ocr.textOverlay);
    const providerPartial =
      String(ocr.exitCode) !== "1" ||
      ocr.providerWarnings.length > 0;

    const warnings = [
      ...parsed.warnings,
      ...ocr.providerWarnings.map((message) => ({
        code: "OCR_PROVIDER_WARNING",
        message,
      })),
    ];

    const response: Record<string, unknown> = {
      success: true,
      documentType: DOCUMENT_TYPE,
      processingStatus: providerPartial ? "partial" : "completed",
      extracted: parsed.extracted,
      warnings,
      metadata: {
        provider: "OCR.space",
        engine: ocr.engine,
        ocrExitCode: ocr.exitCode,
        pagesProcessed: ocr.pageCount,
        processingTimeMs: ocr.elapsedMs,
        detectedMimeType: upload.detectedMime,
      },
    };

    // Never expose passport OCR text or overlay in production.
    if (process.env.OCR_RETURN_RAW_TEXT === "true" && process.env.NODE_ENV !== "production") {
      response.rawText = ocr.rawText;
      response.textOverlay = ocr.textOverlay;
    }

    return NextResponse.json(response, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const errorCode = error instanceof Error ? error.message : "UNKNOWN_ERROR";
    console.error("[ocr/passport] Processing failed:", errorCode);

    if (errorCode === "OCR_NOT_CONFIGURED") {
      return NextResponse.json({ error: "OCR service is not configured." }, { status: 500 });
    }
    if (errorCode === "OCR_TIMEOUT") {
      return NextResponse.json({ error: "The passport OCR request timed out. Please try again." }, { status: 504 });
    }
    if (errorCode === "OCR_NO_TEXT") {
      return NextResponse.json({ error: "No readable text could be extracted from this passport." }, { status: 422 });
    }
    return NextResponse.json({ error: msg(E.UPLOAD_PROCESSING_FAILED) }, { status: 502 });
  }
}
