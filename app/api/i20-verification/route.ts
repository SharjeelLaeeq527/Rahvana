import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  restrictFinancialInformation,
  restrictReviewFields,
} from "@/lib/i20-verification/field-scope";

export const runtime = "nodejs";

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

const updateSchema = z.object({
  id: z.string().uuid(),
  state: z.record(z.string(), z.unknown()).optional(),
  currentStep: z.number().int().min(1).max(5).optional(),
  status: z.enum(["draft", "completed"]).optional(),
});

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const id = request.nextUrl.searchParams.get("id");
  if (id) {
    const { data, error } = await supabase
      .from("i20_verification_sessions")
      .select("*, i20_verification_documents(*), i20_verification_reports(*)")
      .eq("id", id)
      .maybeSingle();
    if (error) return NextResponse.json({ error: "Unable to load verification session" }, { status: 500 });
    if (!data) return NextResponse.json({ error: "Verification session not found" }, { status: 404 });
    return NextResponse.json({ session: data });
  }

  const { data, error } = await supabase
    .from("i20_verification_sessions")
    .select("id, journey_id, status, current_step, state, created_at, updated_at")
    .order("updated_at", { ascending: false })
    .limit(30);
  if (error) return NextResponse.json({ error: "Unable to load verification history" }, { status: 500 });
  return NextResponse.json({ sessions: data ?? [] });
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const schema = z.object({
    journeyId: z.string().uuid().nullable().optional(),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  if (parsed.data.journeyId) {
    const { data: journey, error } = await supabase
      .from("journeys")
      .select("id, journey_type")
      .eq("id", parsed.data.journeyId)
      .eq("user_id", auth.user.id)
      .maybeSingle();
    if (error || !journey) return NextResponse.json({ error: "Journey not found" }, { status: 404 });
    if (!/^F[-]?1$/i.test(String(journey.journey_type).replace("_", "-"))) {
      return NextResponse.json({ error: "This tool is only available for F-1 journeys" }, { status: 403 });
    }
  }

  const { data, error } = await supabase
    .from("i20_verification_sessions")
    .insert({
      user_id: auth.user.id,
      journey_id: parsed.data.journeyId ?? null,
      status: "draft",
      current_step: 1,
      state: {},
    })
    .select("*")
    .single();
  if (error) return NextResponse.json({ error: "Unable to create verification session" }, { status: 500 });
  return NextResponse.json({ session: data }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const updates: Record<string, unknown> = {};
  if (parsed.data.state) {
    const state = parsed.data.state;
    const safeState: Record<string, unknown> = {};
    const i20 = asRecord(state.i20);
    const passport = asRecord(state.passport);
    const admissionLetter = asRecord(state.admissionLetter);

    if (i20) safeState.i20 = restrictReviewFields(i20, "i20");
    if (passport) safeState.passport = restrictReviewFields(passport, "passport");
    if (admissionLetter) {
      safeState.admissionLetter = restrictReviewFields(
        admissionLetter,
        "admission_letter",
      );
    }
    if ("financialInformation" in state) {
      safeState.financialInformation = restrictFinancialInformation(
        state.financialInformation,
      );
    }
    updates.state = safeState;
  }
  if (parsed.data.currentStep) updates.current_step = parsed.data.currentStep;
  if (parsed.data.status) updates.status = parsed.data.status;

  const { data, error } = await supabase
    .from("i20_verification_sessions")
    .update(updates)
    .eq("id", parsed.data.id)
    .eq("user_id", auth.user.id)
    .select("*")
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Unable to save verification session" }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Verification session not found" }, { status: 404 });
  return NextResponse.json({ session: data });
}
