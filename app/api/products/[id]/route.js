import { requireAdmin, requireAuth, requireKasirOrAdmin } from "../../../../src/lib/api/auth.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../../src/lib/api/http.js";
import { mapProductForFrontend } from "../../../../src/lib/api/mappers.js";
import { updateProductSchema } from "../../../../src/lib/api/validators.js";
import { isStaffRole } from "../../../../src/lib/roles.js";

function parseId(raw) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function GET(_request, { params }) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return fail("ID produk tidak valid.", 400);

  const { data, error } = await auth.supabase.from("products").select("*").eq("id", id).maybeSingle();
  if (error) return fail(translateDbError(error, "Gagal memuat produk."), 500);
  if (!data) return fail("Produk tidak ditemukan.", 404);

  const includeCost = isStaffRole(auth.profile?.role);
  return ok({ product: mapProductForFrontend(data, { includeCost }) });
}

export async function PATCH(request, { params }) {
  const auth = await requireKasirOrAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return fail("ID produk tidak valid.", 400);

  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = updateProductSchema.safeParse(body);
  if (!parsed.success) return fail(formatZodError(parsed.error), 400);

  const patch = { ...parsed.data };
  if (patch.spec !== undefined && patch.condition === undefined) {
    if (patch.spec.toLowerCase().includes("second")) patch.condition = "Second";
    else if (patch.spec.toLowerCase().includes("baru")) patch.condition = "Baru";
  }
  // Never overwrite an existing real cost_price unless explicitly provided by staff
  if (patch.cost_price === undefined) {
    delete patch.cost_price;
  }
  if (patch.images !== undefined) {
    patch.images = {
      front: patch.images.front || "",
      side: patch.images.side || "",
      back: patch.images.back || "",
    };
    patch.image_url = patch.images.front || patch.images.side || patch.images.back || "";
  }

  const { data, error } = await auth.supabase
    .from("products")
    .update(patch)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) return fail(translateDbError(error, "Gagal memperbarui produk."), 400);
  if (!data) return fail("Produk tidak ditemukan.", 404);

  return ok({ product: mapProductForFrontend(data, { includeCost: true }), message: "Produk berhasil diperbarui." });
}

export async function DELETE(_request, { params }) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id: rawId } = await params;
  const id = parseId(rawId);
  if (!id) return fail("ID produk tidak valid.", 400);

  const { data, error } = await auth.supabase
    .from("products")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) return fail(translateDbError(error, "Gagal menghapus produk."), 400);
  if (!data) return fail("Produk tidak ditemukan.", 404);

  return ok({ ok: true, id: data.id, message: "Produk berhasil dihapus." });
}
