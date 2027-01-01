import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  restrictOriginalExtraction,
  restrictReviewFields,
} from "@/lib/i20-verification/field-scope";

export const runtime = "nodejs";

const documentSchema = z.object({
  sessionId: z.string().uuid(),
  documentType: z.enum(["i20", "passport", "admission_letter"]),
  originalExtraction: z.record(z.string(), z.unknown()),
  reviewedFields: z.record(z.string(), z.unknown()),
  processingMetadata: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = documentSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid document data" }, { status: 400 });

  const { data: session, error: sessionError } = await supabase
    .from("i20_verification_sessions")
    .select("id")
    .eq("id", parsed.data.sessionId)
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (sessionError || !session) return NextResponse.json({ error: "Verification session not found" }, { status: 404 });

  const { data: latest } = await supabase
    .from("i20_verification_documents")
    .select("version")
    .eq("session_id", parsed.data.sessionId)
    .eq("document_type", parsed.data.documentType)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  const version = (latest?.version ?? 0) + 1;

  const { data, error } = await supabase
    .from("i20_verification_documents")
    .insert({
      session_id: parsed.data.sessionId,
      document_type: parsed.data.documentType,
      version,
      original_extraction: restrictOriginalExtraction(
        parsed.data.originalExtraction,
        parsed.data.documentType,
      ),
      reviewed_fields: restrictReviewFields(
        parsed.data.reviewedFields,
        parsed.data.documentType,
      ),
      processing_metadata: parsed.data.processingMetadata ?? {},
    })
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: "Unable to save extracted document" }, { status: 500 });
  return NextResponse.json({ document: data }, { status: 201 });
}
