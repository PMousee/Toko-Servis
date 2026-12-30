import { requireKasirOrAdmin, requireStaff } from "../../../src/lib/api/auth.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../src/lib/api/http.js";
import { mapSaleRowsForAdmin } from "../../../src/lib/api/mappers.js";
import { createPosSaleSchema } from "../../../src/lib/api/validators.js";

export async function GET() {
  const auth = await requireStaff();
  if (auth.errorResponse) return auth.errorResponse;

  const since = new Date();
  since.setDate(since.getDate() - 45);

  const [
    { data: paidSales, error: salesError },
    { data: pendingRaw, error: pendingError },
    { data: payments, error: payError },
  ] = await Promise.all([
    auth.supabase
      .from("sales")
      .select("*, sale_items(*)")
      .eq("payment_status", "paid")
      .gte("created_at", since.toISOString())
      .order("created_at", { ascending: false }),
    auth.supabase
      .from("sales")
      .select("*, sale_items(*)")
      .eq("channel", "online")
      .eq("payment_status", "pending")
      .order("created_at", { ascending: false })
      .limit(50),
    auth.supabase
      .from("service_payments")
      .select("id, ticket_id, amount, payment_method, paid_at")
      .gte("paid_at", since.toISOString())
      .order("paid_at", { ascending: false }),
  ]);

  if (salesError) return fail(translateDbError(salesError, "Gagal memuat data penjualan."), 500);
  if (pendingError) return fail(translateDbError(pendingError, "Gagal memuat pesanan menunggu konfirmasi."), 500);
  if (payError) return fail(translateDbError(payError, "Gagal memuat pendapatan servis."), 500);

  const pendingOrders = (pendingRaw || []).map((s) => ({
    id: s.id,
    invoice_code: s.invoice_code,
    customer_name: s.customer_name || "Pelanggan",
    customer_phone: s.customer_phone || "",
    delivery_method: s.delivery_method || "Ambil di Toko",
    shipping_address: s.shipping_address || "",
    payment_method: s.payment_method || "Transfer",
    installment_tenor: s.installment_tenor ? Number(s.installment_tenor) : null,
    total_amount: Number(s.total_amount || 0),
    created_at: s.created_at,
    items: (s.sale_items || []).map((it) => ({
      id: it.id,
      product_id: it.product_id,
      name: it.product_name,
      category: it.product_category,
      variant: it.variant || "Standar",
      qty: Number(it.qty || 1),
      unit_price: Number(it.unit_price || 0),
      subtotal: Number(it.subtotal || 0),
    })),
  }));

  return ok({
    sales: mapSaleRowsForAdmin(paidSales || []),
    pendingOrders,
    income: (payments || []).map((p) => ({
      id: p.id,
      ticketId: p.ticket_id,
      date: p.paid_at,
      amount: Number(p.amount || 0),
      method: p.payment_method,
    })),
  });
}

export async function POST(request) {
  const auth = await requireKasirOrAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = createPosSaleSchema.safeParse(body);
  if (!parsed.success) return fail(formatZodError(parsed.error), 400);

  const v = parsed.data;
  const { data, error } = await auth.supabase.rpc("process_pos_sale", {
    p_items: v.items,
    p_payment_method: v.payment_method,
    p_amount_received: v.amount_received ?? null,
    p_customer_name: v.customer_name,
    p_customer_phone: v.customer_phone,
    p_note: v.note,
    p_installment_tenor: v.payment_method === "Cicilan" ? (v.installment_tenor ?? 3) : null,
  });

  if (error) return fail(translateDbError(error, "Gagal memproses transaksi kasir."), 400);

  return ok(
    {
      sale: data,
      message:
        data.payment_method === "Cicilan"
          ? `Cicilan ${data.installment_tenor} bulan (${data.invoice_code}) berhasil dibuat & jadwal angsuran tersinkron.`
          : `Pembayaran ${data.payment_method} (${data.invoice_code}) tercatat. Kembalian RP ${Number(data.change_amount || 0).toLocaleString("id-ID")}.`,
    },
    201,
  );
}
