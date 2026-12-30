import { requireAdmin } from "../../../src/lib/api/auth.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../src/lib/api/http.js";
import { saveFinancialReportSchema } from "../../../src/lib/api/validators.js";

const ALL_METHODS = ["Tunai", "QRIS", "Transfer", "Cicilan", "E-Wallet", "Kartu Kredit"];
// Instant digital/bank settlement methods; Cicilan enters Cash Flow & Cash/Bank as each scheduled installment is paid
const DIGITAL_METHODS = new Set(["QRIS", "Transfer", "E-Wallet", "Kartu Kredit"]);
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

function getWibPeriodRange(period) {
  // Compute midnight boundaries explicitly in WIB (UTC+7) so Vercel UTC servers match local Indonesia day cutoffs
  const nowWib = new Date(Date.now() + WIB_OFFSET_MS);
  const y = nowWib.getUTCFullYear();
  const m = nowWib.getUTCMonth();
  const d = nowWib.getUTCDate();

  if (period === "7d") {
    return { start: new Date(Date.UTC(y, m, d - 6) - WIB_OFFSET_MS), opDays: 7 };
  }
  if (period === "month") {
    return { start: new Date(Date.UTC(y, m, 1) - WIB_OFFSET_MS), opDays: d };
  }
  return { start: new Date(Date.UTC(y, m, d) - WIB_OFFSET_MS), opDays: 1 };
}

export async function GET(request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const period = request.nextUrl.searchParams.get("period") || "today";
  const { start, opDays } = getWibPeriodRange(period);

  const [
    { data: sales, error: sErr },
    { data: servicePays, error: pErr },
    { data: returns, error: rErr },
    { data: products, error: prodErr },
    { data: periodInstallments, error: piErr },
    { data: allInstallmentPlans, error: ipErr },
    { data: allSales },
    { data: allServicePays },
    { data: allReturns },
    { data: snapshots },
  ] = await Promise.all([
    auth.supabase
      .from("sales")
      .select("id, payment_method, total_amount, created_at, sale_items(qty, unit_price, unit_cost, subtotal)")
      .eq("payment_status", "paid")
      .gte("created_at", start.toISOString()),
    auth.supabase
      .from("service_payments")
      .select("id, amount, payment_method, paid_at")
      .gte("paid_at", start.toISOString()),
    auth.supabase
      .from("sales_returns")
      .select("id, qty, refund_amount, restock_item, created_at, sale_items(unit_cost, unit_price)")
      .gte("created_at", start.toISOString()),
    auth.supabase.from("products").select("stock, cost_price, price"),
    auth.supabase
      .from("installment_schedules")
      .select("id, amount, payment_method, paid_at")
      .eq("status", "lunas")
      .gte("paid_at", start.toISOString()),
    auth.supabase
      .from("installment_plans")
      .select("id, sale_id, ticket_id, principal_amount, interest_amount, total_amount, paid_amount, status, created_at")
      .neq("status", "dibatalkan"),
    auth.supabase.from("sales").select("id, payment_method, total_amount").eq("payment_status", "paid"),
    auth.supabase.from("service_payments").select("ticket_id, payment_method, amount"),
    auth.supabase.from("sales_returns").select("refund_amount"),
    auth.supabase
      .from("financial_reports")
      .select("id, report_type, period_label, total_income, total_expense, net_amount, created_at")
      .order("created_at", { ascending: false })
      .limit(12),
  ]);

  if (sErr) return fail(translateDbError(sErr, "Gagal memuat laporan penjualan."), 500);
  if (pErr) return fail(translateDbError(pErr, "Gagal memuat laporan servis."), 500);
  if (rErr) return fail(translateDbError(rErr, "Gagal memuat data retur."), 500);
  if (prodErr) return fail(translateDbError(prodErr, "Gagal memuat nilai persediaan."), 500);
  if (piErr) return fail(translateDbError(piErr, "Gagal memuat pembayaran cicilan."), 500);
  if (ipErr) return fail(translateDbError(ipErr, "Gagal memuat data piutang cicilan."), 500);

  // --- 1. Laba Rugi (Period) ---
  let goods = 0;
  let grossCogs = 0;
  let cashSalesIn = 0;
  let digitalSalesIn = 0;
  let creditSalesReceivable = 0;

  const byMethod = Object.fromEntries(ALL_METHODS.map((m) => [m, 0]));

  for (const sale of sales || []) {
    const saleTotal = Number(sale.total_amount || 0);
    goods += saleTotal;
    if (byMethod[sale.payment_method] !== undefined) {
      byMethod[sale.payment_method] += saleTotal;
    }
    if (sale.payment_method === "Tunai") cashSalesIn += saleTotal;
    else if (DIGITAL_METHODS.has(sale.payment_method)) digitalSalesIn += saleTotal;
    else if (sale.payment_method === "Cicilan") creditSalesReceivable += saleTotal;

    for (const item of sale.sale_items || []) {
      const unitCost = Number(item.unit_cost || 0) || Math.round(Number(item.unit_price || 0) * 0.75);
      grossCogs += unitCost * Number(item.qty || 1);
    }
  }

  let serviceRevenue = 0;
  let cashServiceIn = 0;
  let digitalServiceIn = 0;
  let creditServiceReceivable = 0;

  for (const pay of servicePays || []) {
    const amt = Number(pay.amount || 0);
    serviceRevenue += amt;
    if (pay.payment_method === "Tunai") cashServiceIn += amt;
    else if (DIGITAL_METHODS.has(pay.payment_method)) digitalServiceIn += amt;
    else if (pay.payment_method === "Cicilan") creditServiceReceivable += amt;
  }

  // Installment payments collected in period flow into Arus Kas Masuk
  let installmentTunaiIn = 0;
  let installmentDigitalIn = 0;
  for (const inst of periodInstallments || []) {
    const amt = Number(inst.amount || 0);
    if (inst.payment_method === "Tunai") installmentTunaiIn += amt;
    else installmentDigitalIn += amt;
  }
  const cashInInstallments = installmentTunaiIn + installmentDigitalIn;

  // Installment interest revenue & new installment receivables created in period
  let interestRevenue = 0;
  let periodInstallmentTotal = 0;
  for (const plan of allInstallmentPlans || []) {
    if (plan.created_at && new Date(plan.created_at) >= start) {
      interestRevenue += Number(plan.interest_amount || 0);
      periodInstallmentTotal += Number(plan.total_amount || 0);
    }
  }

  // Reverse COGS for returned items that were restocked back into inventory
  let returnsTotal = 0;
  let restockedCogs = 0;
  for (const r of returns || []) {
    returnsTotal += Number(r.refund_amount || 0);
    if (r.restock_item) {
      const si = r.sale_items;
      const unitCost = Number(si?.unit_cost || 0) || Math.round(Number(si?.unit_price || 0) * 0.75);
      restockedCogs += unitCost * Number(r.qty || 1);
    }
  }

  const cogs = Math.max(0, grossCogs - restockedCogs);
  const netGoods = Math.max(0, goods - returnsTotal);
  const totalRevenue = netGoods + serviceRevenue + interestRevenue;
  const grossProfit = totalRevenue - cogs;
  const operational = totalRevenue > 0 ? 50000 * opDays : 0;
  const netProfit = grossProfit - operational;

  // --- 2. Arus Kas (Period) ---
  const cashInTunai = cashSalesIn + cashServiceIn + installmentTunaiIn;
  const cashInDigital = digitalSalesIn + digitalServiceIn + installmentDigitalIn;
  const totalCashIn = cashInTunai + cashInDigital;
  const totalCashOut = returnsTotal + cogs + operational;
  const netCashFlow = totalCashIn - totalCashOut;

  // --- 3. Neraca (Cumulative Position) ---
  const inventoryValue = (products || []).reduce(
    (acc, p) => acc + Number(p.stock || 0) * (Number(p.cost_price || 0) || Math.round(Number(p.price || 0) * 0.75)),
    0,
  );

  // Track which sales/tickets have installment plans so we never double-count
  const plannedSaleIds = new Set();
  const plannedTicketIds = new Set();
  let cumulativeInstallmentPaid = 0;
  let cumulativeReceivables = 0;
  for (const plan of allInstallmentPlans || []) {
    if (plan.sale_id) plannedSaleIds.add(plan.sale_id);
    if (plan.ticket_id) plannedTicketIds.add(plan.ticket_id);
    const totalAmt = Number(plan.total_amount || 0);
    const paidAmt = Number(plan.paid_amount || 0);
    cumulativeInstallmentPaid += paidAmt;
    cumulativeReceivables += Math.max(0, totalAmt - paidAmt);
  }

  let cumulativeCashBank = cumulativeInstallmentPaid;
  for (const s of allSales || []) {
    const amt = Number(s.total_amount || 0);
    if (s.payment_method === "Cicilan") {
      // Legacy Cicilan sales without a plan count as receivables; planned ones are handled above
      if (!plannedSaleIds.has(s.id)) cumulativeReceivables += amt;
    } else {
      cumulativeCashBank += amt;
    }
  }
  for (const p of allServicePays || []) {
    const amt = Number(p.amount || 0);
    if (p.payment_method === "Cicilan") {
      if (!plannedTicketIds.has(p.ticket_id)) cumulativeReceivables += amt;
    } else {
      cumulativeCashBank += amt;
    }
  }
  const cumulativeReturns = (allReturns || []).reduce((acc, r) => acc + Number(r.refund_amount || 0), 0);
  const netCashBank = Math.max(0, cumulativeCashBank - cumulativeReturns);
  const totalAssets = netCashBank + cumulativeReceivables + inventoryValue;
  const totalLiabilities = 0;
  const totalEquity = totalAssets - totalLiabilities;

  return ok({
    period,
    summary: {
      goods,
      returns: returnsTotal,
      netGoods,
      serviceRevenue,
      interestRevenue,
      totalRevenue,
      cogs,
      grossProfit,
      operational,
      netProfit,
    },
    cashFlow: {
      cashInTunai,
      cashInDigital,
      cashInInstallments,
      creditPending: periodInstallmentTotal > 0 ? periodInstallmentTotal : creditSalesReceivable + creditServiceReceivable,
      totalCashIn,
      cashOutReturns: returnsTotal,
      cashOutCogs: cogs,
      cashOutOperational: operational,
      totalCashOut,
      netCashFlow,
    },
    balanceSheet: {
      cashAndBank: netCashBank,
      receivables: cumulativeReceivables,
      inventoryValue,
      totalAssets,
      totalLiabilities,
      totalEquity,
    },
    methods: ALL_METHODS.map((name) => ({
      name,
      total: byMethod[name],
      millions: Math.round(byMethod[name] / 100000) / 10,
    })),
    snapshots: snapshots || [],
  });
}

export async function POST(request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = saveFinancialReportSchema.safeParse(body);
  if (!parsed.success) return fail(formatZodError(parsed.error), 400);

  const v = parsed.data;
  const { data, error } = await auth.supabase
    .from("financial_reports")
    .insert({
      report_type: v.report_type,
      period_label: v.period_label,
      total_income: v.total_income,
      total_expense: v.total_expense,
      net_amount: v.net_amount,
      payload: v.payload,
      created_by: auth.user.id,
    })
    .select("id, report_type, period_label, total_income, total_expense, net_amount, created_at")
    .single();

  if (error) return fail(translateDbError(error, "Gagal menyimpan arsip laporan keuangan."), 400);

  return ok({ snapshot: data, message: `Arsip ${v.report_type} (${v.period_label}) berhasil disimpan.` }, 201);
}
