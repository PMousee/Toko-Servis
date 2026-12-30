import { requireKasirOrAdmin } from "../../../../../src/lib/api/auth.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../../../src/lib/api/http.js";
import { handoverServiceSchema } from "../../../../../src/lib/api/validators.js";

export async function POST(request, { params }) {
  const auth = await requireKasirOrAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id: rawId } = await params;
  const isNumeric = /^\d+$/.test(rawId);

  const { data: ticket, error: findErr } = await auth.supabase
    .from("service_tickets")
    .select("id, code")
    .eq(isNumeric ? "id" : "code", isNumeric ? Number(rawId) : rawId.toUpperCase())
    .maybeSingle();

  if (findErr) return fail(translateDbError(findErr, "Gagal mencari tiket."), 500);
  if (!ticket) return fail("Tiket servis tidak ditemukan.", 404);

  let paymentMethod = "Tunai";
  let installmentTenor = null;
  let note = "";
  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > 0) {
    const { data: body, error: jsonError } = await parseJson(request);
    if (jsonError) return fail(jsonError, 400);
    const parsed = handoverServiceSchema.safeParse(body);
    if (!parsed.success) return fail(formatZodError(parsed.error), 400);
    paymentMethod = parsed.data.payment_method;
    installmentTenor = parsed.data.installment_tenor ?? null;
    note = parsed.data.note || "";
  }

  const { data, error } = await auth.supabase.rpc("handover_service_ticket", {
    p_ticket_id: ticket.id,
    p_payment_method: paymentMethod,
    p_note: note,
    p_installment_tenor: paymentMethod === "Cicilan" ? (installmentTenor ?? 3) : null,
  });

  if (error) return fail(translateDbError(error, "Gagal memproses serah terima unit."), 400);

  return ok({
    handover: data,
    message: `Unit ${ticket.code} berhasil diserahkan dan pembayaran tercatat.`,
  });
}
