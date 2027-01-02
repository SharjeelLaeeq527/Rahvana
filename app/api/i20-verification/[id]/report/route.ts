import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { generateVerificationReport } from "@/lib/i20-verification/comparison-engine";
import {
  restrictFinancialInformation,
  restrictReviewFields,
} from "@/lib/i20-verification/field-scope";
import type { VerificationReport } from "@/lib/i20-verification/types";

export const runtime = "nodejs";

const fieldReviewSchema = z.object({
  value: z.unknown().nullable(),
  originalValue: z.unknown().nullable(),
  status: z.enum([
    "extracted",
    "missing",
    "unable_to_extract",
    "needs_review",
    "user_corrected",
    "user_confirmed",
  ]),
  explanation: z.string().nullable().optional(),
  confidence: z.enum(["high", "medium", "low"]).nullable().optional(),
  evidence: z.string().nullable().optional(),
  extractionMethod: z.string().nullable().optional(),
  sourceDocument: z.enum(["i20", "passport", "admission_letter"]).nullable().optional(),
});

const reportSchema = z.object({
  i20: z.record(z.string(), fieldReviewSchema),
  passport: z.record(z.string(), fieldReviewSchema),
  admissionLetter: z.record(z.string(), fieldReviewSchema),
  financialInformation: z.object({
    primaryFundingSource: z.union([
      z.literal("personal_savings"),
      z.literal("parents_family"),
      z.literal("scholarship"),
      z.literal("education_loan"),
      z.literal("government_employer_sponsorship"),
      z.literal("other"),
      z.literal(""),
    ]),
    availableFundingAmount: z.number().nonnegative().nullable(),
    currency: z.enum(["USD", "PKR"]),
    sponsorRelationship: z.string(),
    convertedAmountUsd: z.number().nonnegative().nullable().optional(),
    exchangeRatePkrPerUsd: z.number().nonnegative().optional(),
    exchangeEffectiveAt: z.string().optional(),
    exchangeProvider: z.literal("twelvedata").optional(),
  }),
});

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid verification data" }, { status: 400 });

  const { data: session, error: sessionError } = await supabase
    .from("i20_verification_sessions")
    .select("id")
    .eq("id", id)
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (sessionError || !session) return NextResponse.json({ error: "Verification session not found" }, { status: 404 });

  const i20 = restrictReviewFields(parsed.data.i20, "i20");
  const passport = restrictReviewFields(parsed.data.passport, "passport");
  const admissionLetter = restrictReviewFields(
    parsed.data.admissionLetter,
    "admission_letter",
  );
  const financialInformation = restrictFinancialInformation(
    parsed.data.financialInformation,
  );

  const report: VerificationReport = generateVerificationReport(
    i20,
    passport,
    admissionLetter,
    financialInformation,
  );

  const { data: latest } = await supabase
    .from("i20_verification_reports")
    .select("version")
    .eq("session_id", id)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  const version = (latest?.version ?? 0) + 1;

  const { data, error } = await supabase
    .from("i20_verification_reports")
    .insert({ session_id: id, version, report })
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: "Unable to generate report" }, { status: 500 });

  const { error: sessionUpdateError } = await supabase
    .from("i20_verification_sessions")
    .update({
      status: "completed",
      current_step: 5,
      state: { i20, passport, admissionLetter, financialInformation },
    })
    .eq("id", id)
    .eq("user_id", auth.user.id);
  if (sessionUpdateError) {
    return NextResponse.json({ error: "Report generated but verification session could not be completed" }, { status: 500 });
  }

  return NextResponse.json(
    {
      report: data.report,
      reportId: data.id,
      version: data.version,
      generatedAt: data.generated_at,
    },
    { status: 201 },
  );
}
