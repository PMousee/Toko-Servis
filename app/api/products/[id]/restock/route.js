import { requireKasirOrAdmin } from "../../../../../src/lib/api/auth.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../../../src/lib/api/http.js";
import { mapProductForFrontend } from "../../../../../src/lib/api/mappers.js";
import { restockSchema } from "../../../../../src/lib/api/validators.js";

export async function POST(request, { params }) {
  const auth = await requireKasirOrAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id: rawId } = await params;
  const productId = Number(rawId);
  if (!Number.isInteger(productId) || productId <= 0) {
    return fail("ID produk tidak valid.", 400);
  }

  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = restockSchema.safeParse(body);
  if (!parsed.success) return fail(formatZodError(parsed.error), 400);

  const { error: rpcError } = await auth.supabase.rpc("restock_product", {
    p_product_id: productId,
    p_amount: parsed.data.amount,
    p_note: parsed.data.note,
  });

  if (rpcError) return fail(translateDbError(rpcError, "Gagal menambahkan stok."), 400);

  const { data: updated, error: fetchError } = await auth.supabase
    .from("products")
    .select("*")
    .eq("id", productId)
    .single();

  if (fetchError) return fail(translateDbError(fetchError, "Stok diperbarui, gagal memuat ulang data."), 500);

  return ok({ product: mapProductForFrontend(updated, { includeCost: true }), message: "Stok masuk berhasil dicatat." });
}
