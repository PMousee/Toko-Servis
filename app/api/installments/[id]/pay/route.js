import { requireKasirOrAdmin } from "../../../../../src/lib/api/auth.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../../../src/lib/api/http.js";
import { payInstallmentSchema } from "../../../../../src/lib/api/validators.js";

function parseId(raw) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function POST(request, { params }) {
  const auth = await requireKasirOrAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id: rawId } = await params;
  const scheduleId = parseId(rawId);
  if (!scheduleId) return fail("ID jadwal angsuran tidak valid.", 400);

  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = payInstallmentSchema.safeParse(body);
  if (!parsed.success) return fail(formatZodError(parsed.error), 400);

  const { payment_method, note } = parsed.data;
  const { data, error } = await auth.supabase.rpc("pay_installment_schedule", {
    p_schedule_id: scheduleId,
    p_payment_method: payment_method,
    p_note: note || "",
  });

  if (error) {
    return fail(translateDbError(error, "Gagal mencatat pembayaran angsuran."), 400);
  }

  return ok({
    payment: data,
    message: `Angsuran ke-${data.installment_no} (${data.plan_code}) sebesar Rp ${Number(data.amount || 0).toLocaleString("id-ID")} via ${data.payment_method} berhasil dicatat.`,
  });
}
