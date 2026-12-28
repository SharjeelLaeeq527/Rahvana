import {
  f1DependentPatchSchema,
  f1ErrorResponse,
  f1Json,
  F1_DEPENDENT_COLUMNS,
  F1_UUID,
  getF1RouteContext,
  hasOrderedDates,
  invalidF1Id,
  parseF1Body,
} from "@/lib/f1/api";

type RouteContext = { params: Promise<{ id: string; dependentId: string }> };

async function getIds(request: Request, params: RouteContext["params"]) {
  const { id, dependentId } = await params;
  const context = await getF1RouteContext(request, id);
  if (!context.ok) return { ok: false as const, response: context.response };
  if (!F1_UUID.safeParse(dependentId).success) {
    return { ok: false as const, response: invalidF1Id("dependent") };
  }
  return { ok: true as const, context, dependentId };
}

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const ids = await getIds(request, params);
    if (!ids.ok) return ids.response;

    const { data, error } = await ids.context.supabase
      .from("f1_dependents")
      .select(F1_DEPENDENT_COLUMNS)
      .eq("id", ids.dependentId)
      .eq("journey_id", ids.context.journey.id)
      .maybeSingle();
    if (error) throw error;
    if (!data) return f1Json({ error: "F-1 dependent not found." }, 404);

    return f1Json({ success: true, data });
  } catch (error) {
    return f1ErrorResponse("f1-dependent.GET", error);
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const ids = await getIds(request, params);
    if (!ids.ok) return ids.response;

    const parsed = await parseF1Body(request, f1DependentPatchSchema);
    if (!parsed.ok) return parsed.response;

    const { data: current, error: currentError } = await ids.context.supabase
      .from("f1_dependents")
      .select("i20_program_start_date, i20_program_end_date")
      .eq("id", ids.dependentId)
      .eq("journey_id", ids.context.journey.id)
      .maybeSingle();
    if (currentError) throw currentError;
    if (!current) return f1Json({ error: "F-1 dependent not found." }, 404);

    const startDate =
      "i20_program_start_date" in parsed.data
        ? parsed.data.i20_program_start_date
        : current.i20_program_start_date;
    const endDate =
      "i20_program_end_date" in parsed.data
        ? parsed.data.i20_program_end_date
        : current.i20_program_end_date;
    if (!hasOrderedDates(startDate, endDate)) {
      return f1Json(
        { error: "i20_program_end_date must not be before i20_program_start_date." },
        400
      );
    }

    const { data, error } = await ids.context.supabase
      .from("f1_dependents")
      .update(parsed.data)
      .eq("id", ids.dependentId)
      .eq("journey_id", ids.context.journey.id)
      .select("id, journey_id, updated_at")
      .maybeSingle();
    if (error) throw error;
    if (!data) return f1Json({ error: "F-1 dependent not found." }, 404);

    return f1Json({ success: true, data });
  } catch (error) {
    return f1ErrorResponse("f1-dependent.PATCH", error);
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    const ids = await getIds(request, params);
    if (!ids.ok) return ids.response;

    const { data, error } = await ids.context.supabase
      .from("f1_dependents")
      .delete()
      .eq("id", ids.dependentId)
      .eq("journey_id", ids.context.journey.id)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) return f1Json({ error: "F-1 dependent not found." }, 404);

    return f1Json({ success: true, data: { id: data.id } });
  } catch (error) {
    return f1ErrorResponse("f1-dependent.DELETE", error);
  }
}
