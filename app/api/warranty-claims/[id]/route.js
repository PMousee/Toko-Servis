import { requireAdmin, requireTeknisiOrAdmin } from "../../../../src/lib/api/auth.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../../src/lib/api/http.js";
import { updateWarrantyClaimSchema } from "../../../../src/lib/api/validators.js";

function parseId(raw) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function PATCH(request, { params }) {
  const auth = await requireTeknisiOrAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return fail("ID klaim garansi tidak valid.", 400);

  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = updateWarrantyClaimSchema.safeParse(body);
  if (!parsed.success) return fail(formatZodError(parsed.error), 400);

  const { data, error } = await auth.supabase
    .from("warranty_claims")
    .update({
      status: parsed.data.status,
      resolution_note: parsed.data.resolution_note,
      handled_by: auth.user.id,
    })
    .eq("id", id)
    .select("id, claim_code, customer_id, customer_name, customer_phone, source_type, reference_code, item_name, issue, status, resolution_note, created_at, updated_at")
    .maybeSingle();

  if (error) return fail(translateDbError(error, "Gagal memperbarui klaim garansi."), 400);
  if (!data) return fail("Klaim garansi tidak ditemukan.", 404);

  return ok({ claim: data, message: `Status klaim ${data.claim_code} diperbarui menjadi ${data.status}.` });
}

export async function DELETE(_request, { params }) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return fail("ID klaim garansi tidak valid.", 400);

  const { data, error } = await auth.supabase
    .from("warranty_claims")
    .delete()
    .eq("id", id)
    .select("id, claim_code")
    .maybeSingle();

  if (error) return fail(translateDbError(error, "Gagal menghapus klaim garansi."), 400);
  if (!data) return fail("Klaim garansi tidak ditemukan.", 404);

  return ok({ ok: true, id: data.id, message: `Klaim ${data.claim_code} berhasil dihapus.` });
}
