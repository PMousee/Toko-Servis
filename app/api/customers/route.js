import { requireAdmin, requireSuperAdmin } from "../../../src/lib/api/auth.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../src/lib/api/http.js";
import { createWalkinCustomerAccountSchema } from "../../../src/lib/api/validators.js";

const normalizePhone = (v) => String(v || "").replace(/\D/g, "");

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
      .select("id, code, channel, customer_id, customer_name, customer_phone, unit_name, complaint, status, final_cost, estimated_cost, created_at")
      .order("created_at", { ascending: false })
      .limit(200),
    auth.supabase
      .from("warranty_claims")
      .select("id, claim_code, customer_id, customer_name, customer_phone, reference_code, item_name, status, created_at")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  if (pErr) return fail(translateDbError(pErr, "Gagal memuat data pelanggan."), 500);
  if (sErr) return fail(translateDbError(sErr, "Gagal memuat histori penjualan pelanggan."), 500);
  if (tErr) return fail(translateDbError(tErr, "Gagal memuat histori servis pelanggan."), 500);
  if (cErr) return fail(translateDbError(cErr, "Gagal memuat data klaim garansi."), 500);

  const matchedSaleIds = new Set();
  const matchedTicketIds = new Set();
  const matchedClaimIds = new Set();

  const registeredCustomers = (profiles || []).map((c) => {
    const phoneDigits = normalizePhone(c.phone);
    const matchSale = (s) =>
      s.customer_id === c.id || (phoneDigits.length >= 8 && normalizePhone(s.customer_phone) === phoneDigits);
    const matchTicket = (t) =>
      t.customer_id === c.id || (phoneDigits.length >= 8 && normalizePhone(t.customer_phone) === phoneDigits);
    const matchClaim = (cl) =>
      cl.customer_id === c.id || (phoneDigits.length >= 8 && normalizePhone(cl.customer_phone) === phoneDigits);

    const custSales = (sales || []).filter(matchSale);
    const custTickets = (tickets || []).filter(matchTicket);
    const custClaims = (claims || []).filter(matchClaim);

    custSales.forEach((s) => matchedSaleIds.add(s.id));
    custTickets.forEach((t) => matchedTicketIds.add(t.id));
    custClaims.forEach((cl) => matchedClaimIds.add(cl.id));

    const totalSpent =
      custSales
        .filter((s) => s.payment_status === "paid")
        .reduce((acc, s) => acc + Number(s.total_amount || 0), 0) +
      custTickets
        .filter((t) => t.status === "diambil")
        .reduce((acc, t) => acc + Number(t.final_cost || t.estimated_cost || 0), 0);

    return {
      ...c,
      hasAccount: true,
      ticketIds: custTickets.map((t) => t.id),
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
        channel: t.channel || "walk_in",
        unit_name: t.unit_name,
        complaint: t.complaint,
        status: t.status,
        cost: Number(t.final_cost || t.estimated_cost || 0),
        created_at: t.created_at,
      })),
      recentClaims: custClaims.slice(0, 10),
    };
  });

  // Group offline / walk-in customers who do not have an app account yet
  const offlineMap = new Map();
  const getOfflineGroup = (name, phone, createdAt) => {
    const cleanName = String(name || "").trim();
    const cleanPhone = String(phone || "").trim();
    const digits = normalizePhone(cleanPhone);
    const key = digits.length >= 8 ? `phone:${digits}` : `name:${cleanName.toLowerCase()}`;
    if (!offlineMap.has(key)) {
      offlineMap.set(key, {
        id: `offline:${key}`,
        hasAccount: false,
        full_name: cleanName || "Pelanggan Offline",
        email: "",
        phone: cleanPhone,
        city: "Bandung",
        address: "",
        role: "pelanggan",
        created_at: createdAt,
        sales: [],
        tickets: [],
        claims: [],
      });
    }
    const grp = offlineMap.get(key);
    if (cleanName && grp.full_name === "Pelanggan Offline") grp.full_name = cleanName;
    if (cleanPhone && !grp.phone) grp.phone = cleanPhone;
    if (createdAt && new Date(createdAt) > new Date(grp.created_at)) {
      grp.created_at = createdAt;
    }
    return grp;
  };

  for (const t of tickets || []) {
    if (t.customer_id || matchedTicketIds.has(t.id)) continue;
    const grp = getOfflineGroup(t.customer_name, t.customer_phone, t.created_at);
    grp.tickets.push(t);
  }

  for (const s of sales || []) {
    if (s.customer_id || matchedSaleIds.has(s.id)) continue;
    const digits = normalizePhone(s.customer_phone);
    const cleanName = String(s.customer_name || "").trim();
    // Only surface walk-in sales if they have a real phone or non-generic customer name
    if (digits.length < 8 && (!cleanName || cleanName.toLowerCase() === "pelanggan walk-in")) continue;
    const grp = getOfflineGroup(cleanName, s.customer_phone, s.created_at);
    grp.sales.push(s);
  }

  for (const cl of claims || []) {
    if (cl.customer_id || matchedClaimIds.has(cl.id)) continue;
    const grp = getOfflineGroup(cl.customer_name, cl.customer_phone, cl.created_at);
    grp.claims.push(cl);
  }

  const offlineCustomers = [...offlineMap.values()].map((grp) => {
    const totalSpent =
      grp.sales
        .filter((s) => s.payment_status === "paid")
        .reduce((acc, s) => acc + Number(s.total_amount || 0), 0) +
      grp.tickets
        .filter((t) => t.status === "diambil")
        .reduce((acc, t) => acc + Number(t.final_cost || t.estimated_cost || 0), 0);

    return {
      id: grp.id,
      hasAccount: false,
      full_name: grp.full_name,
      email: "",
      phone: grp.phone,
      city: grp.city,
      address: grp.address,
      role: "pelanggan",
      created_at: grp.created_at,
      ticketIds: grp.tickets.map((t) => t.id),
      salesCount: grp.sales.length,
      serviceCount: grp.tickets.length,
      claimCount: grp.claims.length,
      totalSpent,
      recentSales: grp.sales.slice(0, 10).map((s) => ({
        id: s.id,
        invoice_code: s.invoice_code,
        total_amount: Number(s.total_amount || 0),
        payment_method: s.payment_method,
        created_at: s.created_at,
        items: (s.sale_items || []).map((i) => `${i.product_name} ×${i.qty}`).join(", "),
      })),
      recentServices: grp.tickets.slice(0, 10).map((t) => ({
        id: t.id,
        code: t.code,
        channel: t.channel || "walk_in",
        unit_name: t.unit_name,
        complaint: t.complaint,
        status: t.status,
        cost: Number(t.final_cost || t.estimated_cost || 0),
        created_at: t.created_at,
      })),
      recentClaims: grp.claims.slice(0, 10),
    };
  });

  const customers = [...registeredCustomers, ...offlineCustomers].sort(
    (a, b) => new Date(b.created_at) - new Date(a.created_at),
  );

  return ok({
    customers,
    stats: {
      total: customers.length,
      registered: registeredCustomers.length,
      offline: offlineCustomers.length,
    },
  });
}

export async function POST(request) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = createWalkinCustomerAccountSchema.safeParse(body);
  if (!parsed.success) return fail(formatZodError(parsed.error), 400);

  const v = parsed.data;
  const { data, error } = await auth.supabase.rpc("create_walkin_customer_account", {
    p_full_name: v.full_name,
    p_email: v.email,
    p_password: v.password,
    p_phone: v.phone,
    p_address: v.address,
    p_city: v.city,
    p_ticket_ids: v.ticket_ids?.length ? v.ticket_ids : null,
  });

  if (error) {
    const msg = translateDbError(error, "Gagal membuatkan akun pelanggan.");
    const status = msg.toLowerCase().includes("sudah terdaftar") ? 409 : 400;
    return fail(msg, status);
  }

  const linked = Number(data?.linked_services || 0);
  const msg =
    linked > 0
      ? `Akun berhasil dibuat untuk ${v.full_name} dan langsung terintegrasi dengan ${linked} servis.`
      : `Akun berhasil dibuat untuk ${v.full_name}.`;

  return ok({ customer: data, message: msg }, 201);
}

export async function DELETE(request) {
  const auth = await requireSuperAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const rawId = typeof body?.id === "string" ? body.id.trim() : "";
  const isRegistered = Boolean(rawId && !rawId.startsWith("offline:"));
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
  const name = typeof body?.full_name === "string" ? body.full_name.trim() : "";

  const { data, error } = await auth.supabase.rpc("delete_customer_data", {
    p_customer_id: isRegistered ? rawId : null,
    p_phone: phone,
    p_name: name,
  });

  if (error) {
    return fail(translateDbError(error, "Gagal menghapus data pelanggan."), 400);
  }

  return ok({
    deleted: data,
    message: `Data pelanggan ${data?.customer_name || name || ""} berhasil dihapus.`,
  });
}
