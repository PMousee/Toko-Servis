import { requireAuth } from "../../../../src/lib/api/auth.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../../src/lib/api/http.js";
import { trackingDecisionSchema } from "../../../../src/lib/api/validators.js";

export async function POST(request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = trackingDecisionSchema.safeParse(body);
  if (!parsed.success) return fail(formatZodError(parsed.error), 400);

  const { code, decision, return_delivery_method, return_address, payment_method } = parsed.data;
  const { data: ticket, error } = await auth.supabase.rpc("respond_service_approval", {
    p_code: code,
    p_decision: decision,
    p_return_delivery_method: return_delivery_method ?? null,
    p_return_address: return_address ?? "",
    p_payment_method: payment_method ?? null,
  });

  if (error) return fail(translateDbError(error, "Gagal menyimpan keputusan persetujuan biaya."), 400);

  const chosenDelivery = ticket?.return_delivery_method || return_delivery_method || "Ambil di Tempat";
  const chosenPayment = ticket?.preferred_payment_method || payment_method || "Tunai";
  const needsWaPayment =
    decision === "approve" &&
    (chosenDelivery === "Antar Kurir NexService" || chosenDelivery === "Kirim via Ekspedisi") &&
    (chosenPayment === "Transfer" || chosenPayment === "QRIS");

  const message =
    decision === "approve"
      ? needsWaPayment
        ? `Biaya disetujui (${chosenDelivery} · ${chosenPayment}). Lanjutkan ke WhatsApp Customer Service untuk informasi ongkir & pembayaran.`
        : `Terima kasih! Biaya disetujui (${chosenDelivery} · ${chosenPayment}), teknisi akan segera mengerjakan unit kamu.`
      : "Perbaikan ditolak. Unit dapat diambil kembali tanpa biaya pengecekan.";

  return ok({ ticket, message });
}
