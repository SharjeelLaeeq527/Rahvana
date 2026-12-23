import {
  f1AppointmentPatchSchema,
  f1ErrorResponse,
  f1Json,
  F1_APPOINTMENT_COLUMNS,
  F1_UUID,
  getF1RouteContext,
  invalidF1Id,
  parseF1Body,
} from "@/lib/f1/api";

type RouteContext = {
  params: Promise<{ id: string; dependentId: string; appointmentId: string }>;
};

async function getIds(request: Request, params: RouteContext["params"]) {
  const { id, dependentId, appointmentId } = await params;
  const context = await getF1RouteContext(request, id);
  if (!context.ok) return { ok: false as const, response: context.response };
  if (!F1_UUID.safeParse(dependentId).success) {
    return { ok: false as const, response: invalidF1Id("dependent") };
  }
  if (!F1_UUID.safeParse(appointmentId).success) {
    return { ok: false as const, response: invalidF1Id("appointment") };
  }
  return { ok: true as const, context, dependentId, appointmentId };
}

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const ids = await getIds(request, params);
    if (!ids.ok) return ids.response;

    const { data, error } = await ids.context.supabase
      .from("f1_dependent_appointments")
      .select(F1_APPOINTMENT_COLUMNS)
      .eq("id", ids.appointmentId)
      .eq("dependent_id", ids.dependentId)
      .eq("journey_id", ids.context.journey.id)
      .maybeSingle();
    if (error) throw error;
    if (!data) return f1Json({ error: "F-1 appointment not found." }, 404);

    return f1Json({ success: true, data });
  } catch (error) {
    return f1ErrorResponse("f1-dependent-appointment.GET", error);
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const ids = await getIds(request, params);
    if (!ids.ok) return ids.response;

    const parsed = await parseF1Body(request, f1AppointmentPatchSchema);
    if (!parsed.ok) return parsed.response;

    const { data, error } = await ids.context.supabase
      .from("f1_dependent_appointments")
      .update(parsed.data)
      .eq("id", ids.appointmentId)
      .eq("dependent_id", ids.dependentId)
      .eq("journey_id", ids.context.journey.id)
      .select("id, updated_at")
      .maybeSingle();
    if (error) throw error;
    if (!data) return f1Json({ error: "F-1 appointment not found." }, 404);

    return f1Json({ success: true, data });
  } catch (error) {
    return f1ErrorResponse("f1-dependent-appointment.PATCH", error);
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    const ids = await getIds(request, params);
    if (!ids.ok) return ids.response;

    const { data, error } = await ids.context.supabase
      .from("f1_dependent_appointments")
      .delete()
      .eq("id", ids.appointmentId)
      .eq("dependent_id", ids.dependentId)
      .eq("journey_id", ids.context.journey.id)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) return f1Json({ error: "F-1 appointment not found." }, 404);

    return f1Json({ success: true, data: { id: data.id } });
  } catch (error) {
    return f1ErrorResponse("f1-dependent-appointment.DELETE", error);
  }
}
