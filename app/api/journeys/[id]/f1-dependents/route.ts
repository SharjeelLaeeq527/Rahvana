import {
  f1DependentCreateSchema,
  f1ErrorResponse,
  f1Json,
  F1_DEPENDENT_COLUMNS,
  parseF1Body,
  parseF1Pagination,
  getF1RouteContext,
  hasOrderedDates,
} from "@/lib/f1/api";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const context = await getF1RouteContext(request, id);
    if (!context.ok) return context.response;

    const pagination = parseF1Pagination(request);
    if (!pagination.ok) return pagination.response;

    const { data, error } = await context.supabase
      .from("f1_dependents")
      .select(F1_DEPENDENT_COLUMNS)
      .eq("journey_id", context.journey.id)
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
    return f1ErrorResponse("f1-dependents.GET", error);
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const { id } = await params;
    const context = await getF1RouteContext(request, id);
    if (!context.ok) return context.response;

    const parsed = await parseF1Body(request, f1DependentCreateSchema);
    if (!parsed.ok) return parsed.response;
    if (!hasOrderedDates(parsed.data.i20_program_start_date, parsed.data.i20_program_end_date)) {
      return f1Json(
        { error: "i20_program_end_date must not be before i20_program_start_date." },
        400
      );
    }

    const { error: detailsError } = await context.supabase
      .from("f1_journey_details")
      .upsert(
        { journey_id: context.journey.id },
        { onConflict: "journey_id", ignoreDuplicates: true }
      );
    if (detailsError) throw detailsError;

    const { data, error } = await context.supabase
      .from("f1_dependents")
      .insert({ journey_id: context.journey.id, ...parsed.data })
      .select("id, journey_id, created_at, updated_at")
      .single();
    if (error) throw error;

    return f1Json({ success: true, data }, 201);
  } catch (error) {
    return f1ErrorResponse("f1-dependents.POST", error);
  }
}
