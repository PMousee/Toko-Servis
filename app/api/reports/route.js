import { requireStaff } from "../../../src/lib/api/auth.js";
import { fail, ok, translateDbError } from "../../../src/lib/api/http.js";

export async function GET(request) {
  const auth = await requireStaff();
  if (auth.errorResponse) return auth.errorResponse;

  const period = request.nextUrl.searchParams.get("period") || "today";
  const now = new Date();
  let start;
  let opDays = 1;

  if (period === "7d") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    opDays = 7;
  } else if (period === "month") {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
    opDays = now.getDate();
  } else {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    opDays = 1;
  }

  const [{ data: sales, error: sErr }, { data: servicePays, error: pErr }] = await Promise.all([
    auth.supabase
      .from("sales")
      .select("id, payment_method, total_amount, created_at, sale_items(qty, unit_price, unit_cost, subtotal)")
      .neq("payment_status", "cancelled")
      .gte("created_at", start.toISOString()),
    auth.supabase
      .from("service_payments")
      .select("id, amount, payment_method, paid_at")
      .gte("paid_at", start.toISOString()),
  ]);

  if (sErr) return fail(translateDbError(sErr, "Gagal memuat laporan penjualan."), 500);
  if (pErr) return fail(translateDbError(pErr, "Gagal memuat laporan servis."), 500);

  let goods = 0;
  let cogs = 0;
  const byMethod = { Tunai: 0, QRIS: 0, Transfer: 0, Cicilan: 0 };

  for (const sale of sales || []) {
    const saleTotal = Number(sale.total_amount || 0);
    goods += saleTotal;
    if (byMethod[sale.payment_method] !== undefined) {
      byMethod[sale.payment_method] += saleTotal;
    }
    for (const item of sale.sale_items || []) {
      const unitCost = Number(item.unit_cost || 0) || Math.round(Number(item.unit_price || 0) * 0.75);
      cogs += unitCost * Number(item.qty || 1);
    }
  }

  const serviceRevenue = (servicePays || []).reduce((acc, p) => acc + Number(p.amount || 0), 0);
  const totalRevenue = goods + serviceRevenue;
  const grossProfit = totalRevenue - cogs;
  const operational = totalRevenue > 0 ? 50000 * opDays : 0;
  const netProfit = grossProfit - operational;

  return ok({
    period,
    summary: {
      goods,
      serviceRevenue,
      totalRevenue,
      cogs,
      grossProfit,
      operational,
      netProfit,
    },
    methods: Object.entries(byMethod).map(([name, total]) => ({
      name,
      total,
      millions: Math.round(total / 100000) / 10,
    })),
  });
}
