import { requireAuth } from "../../../src/lib/api/auth.js";
import { isStaffRole } from "../../../src/lib/roles.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../src/lib/api/http.js";
import { mapServiceTicketForAdmin } from "../../../src/lib/api/mappers.js";
import { createServiceSchema } from "../../../src/lib/api/validators.js";

export async function GET(request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const isStaff = isStaffRole(auth.profile.role);
  const includeClosed = request.nextUrl.searchParams.get("includeClosed") === "true";

  let query = auth.supabase
    .from("service_tickets")
    .select("*, service_ticket_items(*), service_status_logs(*)")
    .order("created_at", { ascending: false });

  if (!isStaff) {
    query = query.eq("customer_id", auth.user.id);
  } else if (!includeClosed) {
    query = query.not("status", "in", "(diambil,dibatalkan)");
  }

  const [{ data: tickets, error }, { data: techs }, { data: queueCount }] = await Promise.all([
    query,
    isStaff
      ? auth.supabase.from("technicians").select("id, name, specialty, is_active").eq("is_active", true).order("name")
      : Promise.resolve({ data: [] }),
    auth.supabase.rpc("get_public_queue_count"),
  ]);

  if (error) return fail(translateDbError(error, "Gagal memuat daftar servis."), 500);

  return ok({
    services: (tickets || []).map(mapServiceTicketForAdmin),
    technicians: (techs || []).map((t) => t.name),
    queueCount: Number(queueCount || 0),
  });
}

export async function POST(request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;
  if (auth.profile.role === "kasir") {
    return fail("Akses ditolak: menu terima servis hanya untuk Super Admin, Admin, atau Teknisi.", 403);
  }

  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = createServiceSchema.safeParse(body);
  if (!parsed.success) return fail(formatZodError(parsed.error), 400);

  const v = parsed.data;

  const { data: created, error: rpcError } = await auth.supabase.rpc("create_service_ticket", {
    p_customer_name: v.customer_name,
    p_customer_phone: v.customer_phone,
    p_unit_name: v.unit_name,
    p_complaint: v.complaint,
    p_device_type: v.device_type,
    p_delivery_method: v.delivery_method,
    p_pickup_address: v.pickup_address,
    p_scheduled_date: v.scheduled_date,
    p_customer_note: v.customer_note,
    p_estimated_cost: v.estimated_cost,
    p_photo_url: v.photo_url,
    p_photo_note: v.photo_note,
    p_return_delivery_method: v.return_delivery_method,
    p_return_address: v.return_address,
  });

  if (rpcError) {
    return fail(translateDbError(rpcError, "Gagal membuat tiket servis."), 400);
  }

  const { data: fullTicket } = await auth.supabase
    .from("service_tickets")
    .select("*, service_ticket_items(*), service_status_logs(*)")
    .eq("id", created.id)
    .maybeSingle();

  return ok(
    {
      ticket: fullTicket ? mapServiceTicketForAdmin(fullTicket) : created,
      code: created.code,
      message: `Tiket servis ${created.code} berhasil dibuat.`,
    },
    201,
  );
}
