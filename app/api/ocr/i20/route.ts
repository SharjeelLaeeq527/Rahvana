import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { E, msg } from "@/lib/errors";
import { readValidatedDocumentUpload } from "@/lib/document-ocr/uploadRequest";
import { parseI20, runOcrSpace } from "@/lib/document-ocr/i20Extraction";

export const runtime = "nodejs";
export const maxDuration = 60;

const DOCUMENT_TYPE = "i20";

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
    const parsed = parseI20(ocr.pages, ocr.rawText);
    const providerPartial =
      String(ocr.exitCode) !== "1" ||
      ocr.providerWarnings.length > 0 ||
      !ocr.hasOverlay;

    const warnings = [
      ...parsed.warnings,
      ...ocr.providerWarnings.map((message) => ({
        code: "OCR_PROVIDER_WARNING",
        message,
      })),
    ];

    // The first-page parser already marks missing fields; this extra warning
    // explains why a text-only extraction should receive manual review.
    if (!ocr.hasOverlay) {
      warnings.push({
        code: "OCR_OVERLAY_UNAVAILABLE",
        message: "Word-level OCR coordinates were unavailable. Fields extracted using text fallback should be reviewed.",
      });
    }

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
        overlayAvailable: ocr.hasOverlay,
        overlayWordsAvailable: ocr.overlayWordCount,
        processingTimeMs: ocr.elapsedMs,
        detectedMimeType: upload.detectedMime,
      },
    };

    // Raw OCR text is deliberately disabled in production because it contains
    // personal information and is not needed by API consumers.
    if (process.env.OCR_RETURN_RAW_TEXT === "true" && process.env.NODE_ENV !== "production") {
      response.rawText = ocr.rawText;
      response.textOverlay = ocr.sourcePages.map((page, index) => ({
        page: index + 1,
        lines: page.TextOverlay?.Lines ?? [],
      }));
    }

    return NextResponse.json(response, {
      headers: { "Cache-Control": "no-store, max-age=0", Pragma: "no-cache" },
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "UNKNOWN_ERROR";
    console.error("[ocr/i20] Processing failed:", code);

    if (code === "OCR_NOT_CONFIGURED") {
      return NextResponse.json({ error: "OCR service is not configured." }, { status: 500 });
    }
    if (code === "OCR_TIMEOUT") {
      return NextResponse.json({ error: "The document OCR request timed out. Please try again." }, { status: 504 });
    }
    if (code === "OCR_NO_TEXT") {
      return NextResponse.json({ error: "No readable text could be extracted from this I-20." }, { status: 422 });
    }
    if (code === "OCR_PROVIDER_REQUEST_FAILED") {
      return NextResponse.json({ error: "The OCR provider could not process the document. Please try again." }, { status: 502 });
    }
    return NextResponse.json({ error: msg(E.UPLOAD_PROCESSING_FAILED) }, { status: 502 });
  }
}
