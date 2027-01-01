import { after } from "next/server";
import {
  getF1RouteContext,
  f1DetailsPatchSchema,
  f1ErrorResponse,
  f1Json,
  F1_DETAILS_COLUMNS,
  hasOrderedDates,
  parseF1Body,
} from "@/lib/f1/api";
import { UnifiedReminderEngine } from "@/lib/notifications/UnifiedReminderEngine";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** Schedules the start date reminders right away; a failure must not fail the save. */
function syncReminders(journeyId: string) {
  after(async () => {
    try {
      const engine = new UnifiedReminderEngine(supabaseAdmin);
      await engine.checkAndScheduleAll(journeyId);
      await engine.runSuppression(journeyId);
    } catch (error) {
      console.error("[f1-details.PATCH] reminder sync failed:", error);
    }
  });
}

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const context = await getF1RouteContext(request, id);
    if (!context.ok) return context.response;

    const { data, error } = await context.supabase
      .from("f1_journey_details")
      .select(F1_DETAILS_COLUMNS)
      .eq("journey_id", context.journey.id)
      .maybeSingle();
    if (error) throw error;

    return f1Json({ success: true, data });
  } catch (error) {
    return f1ErrorResponse("f1-details.GET", error);
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const context = await getF1RouteContext(request, id);
    if (!context.ok) return context.response;

    const parsed = await parseF1Body(request, f1DetailsPatchSchema);
    if (!parsed.ok) return parsed.response;

    const { data: current, error: currentError } = await context.supabase
      .from("f1_journey_details")
      .select("program_start_date, program_end_date")
      .eq("journey_id", context.journey.id)
      .maybeSingle();
    if (currentError) throw currentError;

    const startDate =
      "program_start_date" in parsed.data
        ? parsed.data.program_start_date
        : current?.program_start_date;
    const endDate =
      "program_end_date" in parsed.data ? parsed.data.program_end_date : current?.program_end_date;
    if (!hasOrderedDates(startDate, endDate)) {
      return f1Json({ error: "program_end_date must not be before program_start_date." }, 400);
    }

    if (current) {
      const { data, error } = await context.supabase
        .from("f1_journey_details")
        .update(parsed.data)
        .eq("journey_id", context.journey.id)
        .select("journey_id, created_at, updated_at")
        .maybeSingle();
      if (error) throw error;
      if (!data) return f1Json({ error: "F-1 details not found." }, 404);
      syncReminders(context.journey.id);
      return f1Json({ success: true, data });
    }

    const { data, error } = await context.supabase
      .from("f1_journey_details")
      .insert({ journey_id: context.journey.id, ...parsed.data })
      .select("journey_id, created_at, updated_at")
      .single();
    if (error) throw error;
    syncReminders(context.journey.id);
    return f1Json({ success: true, data });
  } catch (error) {
    return f1ErrorResponse("f1-details.PATCH", error);
  }
}
