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

  const { code, decision } = parsed.data;
  const { data: ticket, error } = await auth.supabase.rpc("respond_service_approval", {
    p_code: code,
    p_decision: decision,
  });

  if (error) return fail(translateDbError(error, "Gagal menyimpan keputusan persetujuan biaya."), 400);

  const message =
    decision === "approve"
      ? "Terima kasih! Biaya disetujui, teknisi akan segera mengerjakan unit kamu."
      : "Perbaikan ditolak. Unit dapat diambil kembali tanpa biaya pengecekan.";

  return ok({ ticket, message });
}
