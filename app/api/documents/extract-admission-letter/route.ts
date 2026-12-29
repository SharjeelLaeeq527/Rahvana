import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { E, msg } from "@/lib/errors";
import { readValidatedDocumentUpload } from "@/lib/document-ocr/uploadRequest";
import {
  DOCUMENT_TYPE,
  GEMINI_TIMEOUT_MS,
  MAX_DOCUMENT_TEXT_LENGTH,
  MIN_EMBEDDED_PDF_TEXT_LENGTH,
  extractAdmissionLetterFields,
  extractPdfText,
  extractTextWithOcrSpace,
  normalizeWhitespace,
  truncateDocumentText,
  withTimeout,
} from "@/lib/document-ocr/admissionLetterExtraction";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: msg(E.AUTH_UNAUTHORIZED) }, { status: 401 });
    }

    const upload = await readValidatedDocumentUpload(request);
    if (!upload.ok) {
      return NextResponse.json({ error: upload.error }, { status: upload.status });
    }

    let documentText = "";
    let extractionMethod: "embedded_pdf_text" | "ocr_space";

    if (upload.detectedMime === "application/pdf") {
      try {
        documentText = await extractPdfText(upload.buffer);
      } catch {
        // A scanned or malformed PDF may not contain embedded text.
        documentText = "";
      }

      if (normalizeWhitespace(documentText).length >= MIN_EMBEDDED_PDF_TEXT_LENGTH) {
        extractionMethod = "embedded_pdf_text";
      } else {
        documentText = await extractTextWithOcrSpace(upload.buffer, upload.detectedMime);
        extractionMethod = "ocr_space";
      }
    } else if (upload.detectedMime === "image/jpeg" || upload.detectedMime === "image/png") {
      documentText = await extractTextWithOcrSpace(upload.buffer, upload.detectedMime);
      extractionMethod = "ocr_space";
    } else {
      return NextResponse.json(
        { error: "Unsupported admission letter format. Please upload a PDF, JPEG, or PNG." },
        { status: 415 },
      );
    }

    documentText = normalizeWhitespace(documentText);
    if (!documentText || documentText.length < 20) {
      return NextResponse.json(
        {
          success: false,
          error: "We could not extract enough readable text from this admission letter. Please upload a clearer document.",
          code: "DOCUMENT_TEXT_NOT_FOUND",
        },
        { status: 422 },
      );
    }

    const wasTruncated = documentText.length > MAX_DOCUMENT_TEXT_LENGTH;
    documentText = truncateDocumentText(documentText);
    const extracted = await withTimeout(
      extractAdmissionLetterFields(documentText),
      GEMINI_TIMEOUT_MS,
      "Gemini request timed out.",
    );

    return NextResponse.json({
      success: true,
      documentType: DOCUMENT_TYPE,
      processingStatus: "completed",
      extracted,
      warnings: [
        ...(Object.values(extracted).some((field) => field.status === "needs_review")
          ? [{ code: "FIELDS_NEED_REVIEW", message: "One or more extracted fields need manual review." }]
          : []),
        ...(wasTruncated
          ? [{ code: "DOCUMENT_TEXT_TRUNCATED", message: "The admission letter text was truncated before AI extraction." }]
          : []),
      ],
      metadata: {
        provider: "Gemini",
        model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
        extractionMethod,
        documentTextLength: documentText.length,
        wasTruncated,
      },
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "UNKNOWN_ERROR";
    console.error("[documents/extract-admission-letter] Processing failed:", code);

    if (code.includes("GEMINI_API_KEY")) {
      return NextResponse.json({ error: "AI extraction service is not configured." }, { status: 500 });
    }
    if (code.includes("timed out")) {
      return NextResponse.json({ error: code }, { status: 504 });
    }
    if (code.includes("empty response") || code.includes("invalid JSON") || code.includes("missing")) {
      return NextResponse.json({ error: "The AI extraction service returned an invalid or incomplete response." }, { status: 502 });
    }
    return NextResponse.json({ error: msg(E.UPLOAD_PROCESSING_FAILED) }, { status: 502 });
  }
}
