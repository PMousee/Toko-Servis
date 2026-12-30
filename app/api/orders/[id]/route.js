import { requireKasirOrAdmin } from "../../../../src/lib/api/auth.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../../src/lib/api/http.js";
import { resolveOnlineOrderSchema } from "../../../../src/lib/api/validators.js";

function parseId(raw) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function PATCH(request, { params }) {
  const auth = await requireKasirOrAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return fail("ID pesanan tidak valid.", 400);

  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = resolveOnlineOrderSchema.safeParse(body);
  if (!parsed.success) return fail(formatZodError(parsed.error), 400);

  const { decision, payment_method, installment_tenor, note } = parsed.data;
  const { data, error } = await auth.supabase.rpc("resolve_online_order", {
    p_sale_id: id,
    p_decision: decision,
    p_payment_method: payment_method || null,
    p_note: note || "",
    p_installment_tenor: payment_method === "Cicilan" ? (installment_tenor ?? 3) : installment_tenor ?? null,
  });

  if (error) {
    return fail(translateDbError(error, "Gagal memproses konfirmasi pesanan."), 400);
  }

  const message =
    decision === "approve"
      ? data.payment_method === "Cicilan"
        ? `Pesanan ${data.invoice_code} disetujui (Cicilan ${data.installment_tenor} bln) dan jadwal angsuran otomatis dibuat.`
        : `Pesanan ${data.invoice_code} disetujui (${data.payment_method}) dan stok otomatis diperbarui.`
      : `Pesanan ${data.invoice_code} ditolak/dibatalkan.`;

  return ok({ order: data, message });
}
