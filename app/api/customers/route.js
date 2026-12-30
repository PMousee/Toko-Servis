import { requireAdmin } from "../../../src/lib/api/auth.js";
import { fail, ok, translateDbError } from "../../../src/lib/api/http.js";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const [
    { data: profiles, error: pErr },
    { data: sales, error: sErr },
    { data: tickets, error: tErr },
    { data: claims, error: cErr },
  ] = await Promise.all([
    auth.supabase
      .from("profiles")
      .select("id, full_name, email, phone, city, address, role, created_at")
      .eq("role", "pelanggan")
      .order("created_at", { ascending: false }),
    auth.supabase
      .from("sales")
      .select("id, invoice_code, customer_id, customer_name, customer_phone, total_amount, payment_method, payment_status, created_at, sale_items(product_name, qty)")
      .neq("payment_status", "cancelled")
      .order("created_at", { ascending: false })
      .limit(200),
    auth.supabase
      .from("service_tickets")
      .select("id, code, customer_id, customer_name, customer_phone, unit_name, complaint, status, final_cost, estimated_cost, created_at")
      .order("created_at", { ascending: false })
      .limit(200),
    auth.supabase
      .from("warranty_claims")
      .select("id, claim_code, customer_id, reference_code, item_name, status, created_at")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  if (pErr) return fail(translateDbError(pErr, "Gagal memuat data pelanggan."), 500);
  if (sErr) return fail(translateDbError(sErr, "Gagal memuat histori penjualan pelanggan."), 500);
  if (tErr) return fail(translateDbError(tErr, "Gagal memuat histori servis pelanggan."), 500);
  if (cErr) return fail(translateDbError(cErr, "Gagal memuat data klaim garansi."), 500);

  const normalizePhone = (v) => String(v || "").replace(/\D/g, "");

  const customers = (profiles || []).map((c) => {
    const phoneDigits = normalizePhone(c.phone);
    const matchSale = (s) =>
      s.customer_id === c.id || (phoneDigits.length >= 9 && normalizePhone(s.customer_phone) === phoneDigits);
    const matchTicket = (t) =>
      t.customer_id === c.id || (phoneDigits.length >= 9 && normalizePhone(t.customer_phone) === phoneDigits);

    const custSales = (sales || []).filter(matchSale);
    const custTickets = (tickets || []).filter(matchTicket);
    const custClaims = (claims || []).filter((cl) => cl.customer_id === c.id);

    const totalSpent =
      custSales.reduce((acc, s) => acc + Number(s.total_amount || 0), 0) +
      custTickets
        .filter((t) => t.status === "diambil")
        .reduce((acc, t) => acc + Number(t.final_cost || t.estimated_cost || 0), 0);

    return {
      ...c,
      salesCount: custSales.length,
      serviceCount: custTickets.length,
      claimCount: custClaims.length,
      totalSpent,
      recentSales: custSales.slice(0, 10).map((s) => ({
        id: s.id,
        invoice_code: s.invoice_code,
        total_amount: Number(s.total_amount || 0),
        payment_method: s.payment_method,
        created_at: s.created_at,
        items: (s.sale_items || []).map((i) => `${i.product_name} ×${i.qty}`).join(", "),
      })),
      recentServices: custTickets.slice(0, 10).map((t) => ({
        id: t.id,
        code: t.code,
        unit_name: t.unit_name,
        complaint: t.complaint,
        status: t.status,
        cost: Number(t.final_cost || t.estimated_cost || 0),
        created_at: t.created_at,
      })),
      recentClaims: custClaims.slice(0, 10),
    };
  });

  return ok({ customers });
}
