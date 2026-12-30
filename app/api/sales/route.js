import { requireKasirOrAdmin, requireStaff } from "../../../src/lib/api/auth.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../src/lib/api/http.js";
import { mapSaleRowsForAdmin } from "../../../src/lib/api/mappers.js";
import { createPosSaleSchema } from "../../../src/lib/api/validators.js";

export async function GET() {
  const auth = await requireStaff();
  if (auth.errorResponse) return auth.errorResponse;

  const since = new Date();
  since.setDate(since.getDate() - 45);

  const [{ data: sales, error: salesError }, { data: payments, error: payError }] = await Promise.all([
    auth.supabase
      .from("sales")
      .select("*, sale_items(*)")
      .neq("payment_status", "cancelled")
      .gte("created_at", since.toISOString())
      .order("created_at", { ascending: false }),
    auth.supabase
      .from("service_payments")
      .select("id, ticket_id, amount, payment_method, paid_at")
      .gte("paid_at", since.toISOString())
      .order("paid_at", { ascending: false }),
  ]);

  if (salesError) return fail(translateDbError(salesError, "Gagal memuat data penjualan."), 500);
  if (payError) return fail(translateDbError(payError, "Gagal memuat pendapatan servis."), 500);

  return ok({
    sales: mapSaleRowsForAdmin(sales || []),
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
  });

  if (error) return fail(translateDbError(error, "Gagal memproses transaksi kasir."), 400);

  return ok(
    {
      sale: data,
      message: `Pembayaran ${data.payment_method} (${data.invoice_code}) tercatat. Kembalian RP ${Number(data.change_amount || 0).toLocaleString("id-ID")}.`,
    },
    201,
  );
}
