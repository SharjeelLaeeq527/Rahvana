import {
  f1AppointmentCreateSchema,
  f1ErrorResponse,
  f1Json,
  F1_APPOINTMENT_COLUMNS,
  F1_UUID,
  findF1Dependent,
  getF1RouteContext,
  invalidF1Id,
  parseF1Body,
  parseF1Pagination,
} from "@/lib/f1/api";

type RouteContext = { params: Promise<{ id: string; dependentId: string }> };

async function getIds(request: Request, params: RouteContext["params"]) {
  const { id, dependentId } = await params;
  const context = await getF1RouteContext(request, id);
  if (!context.ok) return { ok: false as const, response: context.response };
  if (!F1_UUID.safeParse(dependentId).success) {
    return { ok: false as const, response: invalidF1Id("dependent") };
  }

  const dependent = await findF1Dependent(context.supabase, context.journey.id, dependentId);
  if (!dependent) {
    return {
      ok: false as const,
      response: f1Json({ error: "F-1 dependent not found." }, 404),
    };
  }
  return { ok: true as const, context, dependent };
}

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const ids = await getIds(request, params);
    if (!ids.ok) return ids.response;

    const pagination = parseF1Pagination(request);
    if (!pagination.ok) return pagination.response;

    const { data, error } = await ids.context.supabase
      .from("f1_dependent_appointments")
      .select(F1_APPOINTMENT_COLUMNS)
      .eq("journey_id", ids.context.journey.id)
      .eq("dependent_id", ids.dependent.id)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(pagination.from, pagination.from + pagination.limit);
    if (error) throw error;

    const rows = data ?? [];
    return f1Json({
      success: true,
      data: rows.slice(0, pagination.limit),
      page: pagination.page,
      limit: pagination.limit,
      has_more: rows.length > pagination.limit,
    });
  } catch (error) {
    return f1ErrorResponse("f1-dependent-appointments.GET", error);
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const ids = await getIds(request, params);
    if (!ids.ok) return ids.response;

    const parsed = await parseF1Body(request, f1AppointmentCreateSchema);
    if (!parsed.ok) return parsed.response;

    const { data, error } = await ids.context.supabase
      .from("f1_dependent_appointments")
      .insert({
        journey_id: ids.context.journey.id,
        dependent_id: ids.dependent.id,
        ...parsed.data,
      })
      .select("id, journey_id, dependent_id, created_at, updated_at")
      .single();
    if (error) throw error;

    return f1Json({ success: true, data }, 201);
  } catch (error) {
    return f1ErrorResponse("f1-dependent-appointments.POST", error);
  }
}
