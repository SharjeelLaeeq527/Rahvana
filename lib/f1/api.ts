import { NextResponse } from "next/server";
import { z } from "zod";
import { getBaseVisaCategory } from "@/lib/candidate/visaCategory";
import { requireActiveSession } from "@/lib/security/session-guard";
import { createClient } from "@/lib/supabase/server";

export type F1Supabase = Awaited<ReturnType<typeof createClient>>;

export const F1_UUID = z.string().uuid();

export const F1_DETAILS_COLUMNS =
  "journey_id, sevis_id, school_name, school_code, program_start_date, program_end_date, level_of_study, funding_source, has_dependents, ds160_application_id, interview_post, interview_date, visa_outcome, created_at, updated_at";
export const F1_DEPENDENT_COLUMNS =
  "id, journey_id, full_name, relationship, date_of_birth, i20_sevis_id, i20_school_name, i20_school_code, i20_issue_date, i20_program_start_date, i20_program_end_date, ds160_application_id, visa_outcome, created_at, updated_at";
export const F1_APPOINTMENT_COLUMNS =
  "id, journey_id, dependent_id, appointment_type, appointment_post, appointment_at, status, notes, created_at, updated_at";

const visaOutcomeSchema = z.enum([
  "pending",
  "approved",
  "refused",
  "administrative_processing",
  "withdrawn",
]);
const nullableText = (max: number) => z.string().trim().min(1).max(max).nullable().optional();
const nullableDate = z.iso.date().nullable().optional();
const nonEmptyObject = (value: object) => Object.keys(value).length > 0;

export const f1DetailsPatchSchema = z
  .object({
    sevis_id: nullableText(128),
    school_name: nullableText(256),
    school_code: nullableText(128),
    program_start_date: nullableDate,
    program_end_date: nullableDate,
    level_of_study: nullableText(128),
    funding_source: nullableText(256),
    ds160_application_id: nullableText(128),
    interview_post: nullableText(256),
    interview_date: nullableDate,
    visa_outcome: visaOutcomeSchema.nullable().optional(),
  })
  .strict()
  .refine(nonEmptyObject, { message: "Provide at least one field to update." });

const dependentFields = {
  full_name: z.string().trim().min(1).max(200),
  relationship: z.enum(["spouse", "child"]),
  date_of_birth: nullableDate,
  i20_sevis_id: nullableText(128),
  i20_school_name: nullableText(256),
  i20_school_code: nullableText(128),
  i20_issue_date: nullableDate,
  i20_program_start_date: nullableDate,
  i20_program_end_date: nullableDate,
  ds160_application_id: nullableText(128),
  visa_outcome: visaOutcomeSchema.nullable().optional(),
};

export const f1DependentCreateSchema = z.object(dependentFields).strict();
export const f1DependentPatchSchema = z
  .object(dependentFields)
  .partial()
  .strict()
  .refine(nonEmptyObject, { message: "Provide at least one field to update." });

const appointmentFields = {
  appointment_type: z.enum(["interview", "biometrics", "other"]).optional(),
  appointment_post: nullableText(256),
  appointment_at: z.iso.datetime({ offset: true }).nullable().optional(),
  status: z.enum(["scheduled", "completed", "cancelled", "rescheduled"]).optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
};

export const f1AppointmentCreateSchema = z
  .object(appointmentFields)
  .strict()
  .refine(nonEmptyObject, { message: "Provide at least one appointment field." });
export const f1AppointmentPatchSchema = z
  .object(appointmentFields)
  .strict()
  .refine(nonEmptyObject, { message: "Provide at least one field to update." });

export function f1Json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export function invalidF1Id(name: string) {
  return f1Json({ error: `Invalid ${name} ID.` }, 400);
}

export async function getF1RouteContext(request: Request, journeyId: string) {
  const supabase = await createClient();
  const session = await requireActiveSession(supabase, request);
  if (!session.ok) {
    session.response.headers.set("Cache-Control", "private, no-store");
    return { ok: false as const, response: session.response };
  }

  if (!F1_UUID.safeParse(journeyId).success) {
    return { ok: false as const, response: invalidF1Id("journey") };
  }

  const { data: journey, error } = await supabase
    .from("journeys")
    .select("id, journey_type")
    .eq("id", journeyId)
    .eq("user_id", session.context.user.id)
    .maybeSingle();
  if (error) throw error;

  if (!journey || getBaseVisaCategory(journey.journey_type) !== "F-1 Student Visa") {
    return {
      ok: false as const,
      response: f1Json({ error: "F-1 journey not found." }, 404),
    };
  }

  return { ok: true as const, supabase, journey };
}

export async function parseF1Body<Schema extends z.ZodType>(
  request: Request,
  schema: Schema
): Promise<{ ok: true; data: z.output<Schema> } | { ok: false; response: NextResponse }> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { ok: false, response: f1Json({ error: "Request body must be valid JSON." }, 400) };
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      response: f1Json(
        {
          error: "Invalid request body.",
          fields: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        400
      ),
    };
  }

  return { ok: true, data: parsed.data };
}

export function parseF1Pagination(request: Request) {
  const url = new URL(request.url);
  const pageValue = url.searchParams.get("page");
  const limitValue = url.searchParams.get("limit");

  const page = pageValue === null ? 1 : Number(pageValue);
  const limit = limitValue === null ? 50 : Number(limitValue);

  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 10_000 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    (pageValue !== null && !/^[1-9]\d*$/.test(pageValue)) ||
    (limitValue !== null && !/^[1-9]\d*$/.test(limitValue))
  ) {
    return {
      ok: false as const,
      response: f1Json(
        { error: "page must be between 1 and 10000 and limit must be between 1 and 100." },
        400
      ),
    };
  }

  return { ok: true as const, page, limit, from: (page - 1) * limit };
}

export function hasOrderedDates(start: string | null | undefined, end: string | null | undefined) {
  return !start || !end || end >= start;
}

export async function findF1Dependent(
  supabase: F1Supabase,
  journeyId: string,
  dependentId: string
) {
  const { data, error } = await supabase
    .from("f1_dependents")
    .select("id, journey_id")
    .eq("id", dependentId)
    .eq("journey_id", journeyId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export function f1ErrorResponse(route: string, error: unknown) {
  const code =
    typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
      ? error.code
      : "UNKNOWN";

  // Log only a fixed route label and database error code, never the error or row data.
  console.error(`[${route}] failed`, { code });

  if (code === "23514") {
    return f1Json({ error: "The supplied F-1 data is invalid." }, 400);
  }
  if (code === "23503" || code === "23505") {
    return f1Json({ error: "The F-1 record changed; reload and try again." }, 409);
  }
  return f1Json({ error: "Unable to process the F-1 request." }, 500);
}
