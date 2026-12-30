import { requireAuth } from "../../../../src/lib/api/auth.js";
import { fail, ok, translateDbError } from "../../../../src/lib/api/http.js";
import { STATUS_LABELS } from "../../../../src/lib/api/mappers.js";

const DATE_FMT = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric" });
const SHORT_DATE_FMT = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short" });
const rp = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const [
    { data: tickets, error: ticketsError },
    { data: sales, error: salesError },
    { data: catalogPrices, error: priceError },
    { data: claims, error: claimsError },
    { data: installmentPlans, error: instError },
    { data: queueCount },
  ] = await Promise.all([
    auth.supabase
      .from("service_tickets")
      .select("*, service_ticket_items(*), service_status_logs(*)")
      .eq("customer_id", auth.user.id)
      .order("created_at", { ascending: false }),
    auth.supabase
      .from("sales")
      .select("*, sale_items(*)")
      .eq("customer_id", auth.user.id)
      .order("created_at", { ascending: false }),
    auth.supabase
      .from("service_catalog_prices")
      .select("device_type, issue_key, label, starting_price, sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    auth.supabase
      .from("warranty_claims")
      .select("id, claim_code, source_type, reference_code, item_name, issue, status, resolution_note, created_at")
      .eq("customer_id", auth.user.id)
      .order("created_at", { ascending: false }),
    auth.supabase
      .from("installment_plans")
      .select("*, installment_schedules(*)")
      .eq("customer_id", auth.user.id)
      .order("created_at", { ascending: false }),
    auth.supabase.rpc("get_public_queue_count"),
  ]);

  if (ticketsError) return fail(translateDbError(ticketsError, "Gagal memuat riwayat servis."), 500);
  if (salesError) return fail(translateDbError(salesError, "Gagal memuat riwayat pembelian."), 500);
  if (priceError) return fail(translateDbError(priceError, "Gagal memuat daftar harga servis."), 500);
  if (claimsError) return fail(translateDbError(claimsError, "Gagal memuat klaim garansi."), 500);
  if (instError) return fail(translateDbError(instError, "Gagal memuat jadwal cicilan."), 500);

  const now = new Date();
  const ticketList = tickets || [];
  const saleList = sales || [];

  const activeServices = ticketList.filter((t) => !["diambil", "dibatalkan"].includes(t.status));
  const pendingApproval = activeServices.filter((t) => t.status === "menunggu_persetujuan").length;

  const activeServiceWarranties = ticketList.filter((t) => t.warranty_until && new Date(t.warranty_until) > now).length;
  const activePurchaseWarranties = saleList.filter(
    (s) => s.payment_status === "paid" && s.warranty_until && new Date(s.warranty_until) > now,
  ).length;

  // Build unified history items matching Akun.jsx structure
  const history = [
    ...ticketList.map((t) => {
      const cost = Number(t.final_cost || t.estimated_cost || 0);
      const tone =
        t.status === "menunggu_persetujuan"
          ? "approval"
          : t.status === "diambil" || t.status === "siap_diambil"
            ? "done"
            : "warranty";
      const warrantyText = t.warranty_until ? ` · Garansi s/d ${SHORT_DATE_FMT.format(new Date(t.warranty_until))}` : "";
      const costText = cost > 0 ? ` · ${t.final_cost ? rp(cost) : `Estimasi ${rp(cost)}`}` : "";
      const returnText =
        t.return_delivery_method && t.return_delivery_method !== "Ambil di Tempat"
          ? ` · ${t.return_delivery_method}`
          : "";
      return {
        id: `#${t.code}`,
        code: t.code,
        type: "Servis",
        rawStatus: t.status,
        unitName: t.unit_name,
        title: `${t.unit_name} — ${t.complaint}`,
        meta: `${DATE_FMT.format(new Date(t.created_at))}${costText}${returnText}${warrantyText}`,
        badge: STATUS_LABELS[t.status] || t.status,
        tone,
        createdAt: t.created_at,
      };
    }),
    ...saleList.map((s) => {
      const firstItem = s.sale_items?.[0];
      const title = firstItem
        ? `${firstItem.product_name}${s.sale_items.length > 1 ? ` (+${s.sale_items.length - 1} lainnya)` : ""}`
        : `Pesanan ${s.invoice_code}`;
      const warrantyText =
        s.payment_status === "paid" && s.warranty_until
          ? ` · Garansi s/d ${SHORT_DATE_FMT.format(new Date(s.warranty_until))}`
          : "";
      const statusBadge =
        s.payment_status === "pending"
          ? "Menunggu Konfirmasi Kasir"
          : s.payment_status === "cancelled"
            ? "Dibatalkan Kasir"
            : "Dikonfirmasi · Garansi Toko";
      const statusTone =
        s.payment_status === "pending"
          ? "approval"
          : s.payment_status === "cancelled"
            ? "warranty"
            : "done";
      return {
        id: `#${s.invoice_code}`,
        code: s.invoice_code,
        type: "Pembelian",
        paymentStatus: s.payment_status,
        title,
        meta: `${DATE_FMT.format(new Date(s.created_at))} · ${rp(s.total_amount)}${warrantyText}`,
        badge: statusBadge,
        tone: statusTone,
        createdAt: s.created_at,
      };
    }),
  ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  // Build customer's devices from their service & purchase records
  const deviceMap = new Map();
  for (const t of ticketList) {
    const key = t.unit_name.toLowerCase();
    if (!deviceMap.has(key)) {
      const isActive = !["diambil", "dibatalkan"].includes(t.status);
      deviceMap.set(key, {
        id: `srv-${t.id}`,
        deviceType: t.device_type || "HP",
        name: t.unit_name,
        note: isActive
          ? `Servis aktif: #${t.code}`
          : t.warranty_until && new Date(t.warranty_until) > now
            ? "Garansi servis aktif"
            : `Terakhir servis #${t.code}`,
        action: isActive ? "Lacak" : "Servis",
        target: isActive ? "lacak" : "service",
        code: isActive ? t.code : "",
      });
    }
  }
  for (const s of saleList) {
    if (s.payment_status !== "paid") continue;
    for (const item of s.sale_items || []) {
      if (!["HP", "Laptop"].includes(item.product_category)) continue;
      const key = item.product_name.toLowerCase();
      if (!deviceMap.has(key)) {
        deviceMap.set(key, {
          id: `buy-${item.id}`,
          deviceType: item.product_category,
          name: item.product_name,
          note: s.warranty_until && new Date(s.warranty_until) > now ? "Garansi toko aktif" : "Riwayat pembelian",
          action: "Servis",
          target: "service",
          code: "",
        });
      }
    }
  }

  // Group service catalog prices by HP / Laptop
  const servicePrices = { HP: [], Laptop: [] };
  for (const row of catalogPrices || []) {
    if (servicePrices[row.device_type]) {
      servicePrices[row.device_type].push({
        id: row.issue_key,
        label: row.label,
        price: Number(row.starting_price || 0),
      });
    }
  }

  const installments = (installmentPlans || []).map((plan) => {
    const schedules = Array.isArray(plan.installment_schedules)
      ? [...plan.installment_schedules]
          .sort((a, b) => Number(a.installment_no) - Number(b.installment_no))
          .map((s) => ({
            id: s.id,
            plan_id: s.plan_id,
            installment_no: Number(s.installment_no),
            due_date: s.due_date,
            amount: Number(s.amount || 0),
            status: s.status,
            payment_method: s.payment_method || null,
            paid_at: s.paid_at || null,
            note: s.note || "",
          }))
      : [];
    const totalAmount = Number(plan.total_amount || 0);
    const paidAmount = Number(plan.paid_amount || 0);
    return {
      id: plan.id,
      plan_code: plan.plan_code,
      source_type: plan.source_type,
      reference_code: plan.reference_code,
      item_summary: plan.item_summary || "",
      principal_amount: Number(plan.principal_amount || totalAmount),
      interest_rate: Number(plan.interest_rate || 0),
      interest_amount: Number(plan.interest_amount || 0),
      total_amount: totalAmount,
      tenor_months: Number(plan.tenor_months || 3),
      monthly_amount: Number(plan.monthly_amount || 0),
      paid_amount: paidAmount,
      remaining_amount: Math.max(0, totalAmount - paidAmount),
      paid_count: schedules.filter((s) => s.status === "lunas").length,
      status: plan.status,
      next_due_date: schedules.find((s) => s.status !== "lunas")?.due_date || null,
      created_at: plan.created_at,
      schedules,
    };
  });

  return ok({
    profile: {
      id: auth.profile.id,
      name: auth.profile.full_name,
      email: auth.profile.email,
      phone: auth.profile.phone || "",
      city: auth.profile.city || "Bandung",
      address: auth.profile.address || "",
      role: auth.profile.role,
    },
    queueCount: Number(queueCount || 0),
    servicePrices,
    stats: {
      activeServices: activeServices.length,
      pendingApproval,
      activeWarranties: activeServiceWarranties + activePurchaseWarranties,
      activeInstallments: installments.filter((i) => i.status === "aktif").length,
    },
    devices: Array.from(deviceMap.values()),
    history,
    claims: claims || [],
    installments,
  });
}
