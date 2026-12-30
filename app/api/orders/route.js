import { requireAuth } from "../../../src/lib/api/auth.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../src/lib/api/http.js";
import { createOnlineOrderSchema } from "../../../src/lib/api/validators.js";

export async function POST(request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = createOnlineOrderSchema.safeParse(body);
  if (!parsed.success) return fail(formatZodError(parsed.error), 400);

  const v = parsed.data;
  const { data, error } = await auth.supabase.rpc("create_online_order", {
    p_product_id: v.product_id,
    p_qty: v.qty,
    p_variant: v.variant,
    p_customer_name: v.customer_name,
    p_customer_phone: v.customer_phone,
    p_delivery_method: "Kurir / Kirim",
    p_shipping_address: v.shipping_address,
    p_payment_method: v.payment_method || "Transfer",
    p_installment_tenor: v.payment_method === "Cicilan" ? (v.installment_tenor ?? 3) : null,
  });

  if (error) return fail(translateDbError(error, "Gagal membuat pesanan produk."), 400);

  return ok(
    {
      order: data,
      message: `Pesanan ${data.invoice_code} berhasil dicatat.`,
    },
    201,
  );
}
