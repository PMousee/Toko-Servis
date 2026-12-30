import { requireKasirOrAdmin } from "../../../src/lib/api/auth.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../src/lib/api/http.js";
import { createReturnSchema } from "../../../src/lib/api/validators.js";

export async function GET() {
  const auth = await requireKasirOrAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { data, error } = await auth.supabase
    .from("sales_returns")
    .select("id, return_code, sale_id, sale_item_id, product_id, product_name, qty, refund_amount, reason, restock_item, created_at, sales(invoice_code, customer_name, payment_method)")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) return fail(translateDbError(error, "Gagal memuat riwayat retur barang."), 500);

  const returns = (data || []).map((r) => ({
    id: r.id,
    return_code: r.return_code,
    sale_id: r.sale_id,
    sale_item_id: r.sale_item_id,
    product_id: r.product_id,
    product_name: r.product_name,
    qty: Number(r.qty || 0),
    refund_amount: Number(r.refund_amount || 0),
    reason: r.reason || "",
    restock_item: Boolean(r.restock_item),
    invoice_code: r.sales?.invoice_code || "-",
    customer_name: r.sales?.customer_name || "Pelanggan",
    payment_method: r.sales?.payment_method || "-",
    created_at: r.created_at,
  }));

  return ok({ returns });
}

export async function POST(request) {
  const auth = await requireKasirOrAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = createReturnSchema.safeParse(body);
  if (!parsed.success) return fail(formatZodError(parsed.error), 400);

  const v = parsed.data;
  const { data, error } = await auth.supabase.rpc("process_sale_return", {
    p_sale_item_id: v.sale_item_id,
    p_qty: v.qty,
    p_reason: v.reason,
    p_restock: v.restock_item,
  });

  if (error) return fail(translateDbError(error, "Gagal memproses retur barang."), 400);

  return ok(
    {
      saleReturn: data,
      message: `Retur ${data.return_code} (${data.product_name} × ${data.qty}) tercatat. Refund RP ${Number(data.refund_amount || 0).toLocaleString("id-ID")}.`,
    },
    201,
  );
}
