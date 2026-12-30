import { requireAuth } from "../../../src/lib/api/auth.js";
import { isStaffRole } from "../../../src/lib/roles.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../src/lib/api/http.js";
import { createWarrantyClaimSchema } from "../../../src/lib/api/validators.js";

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const isStaff = isStaffRole(auth.profile.role);
  let query = auth.supabase
    .from("warranty_claims")
    .select("id, claim_code, customer_id, customer_name, customer_phone, source_type, reference_code, item_name, issue, status, resolution_note, created_at, updated_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (!isStaff) {
    query = query.eq("customer_id", auth.user.id);
  }

  const { data, error } = await query;
  if (error) return fail(translateDbError(error, "Gagal memuat data klaim garansi."), 500);

  return ok({ claims: data || [] });
}

export async function POST(request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = createWarrantyClaimSchema.safeParse(body);
  if (!parsed.success) return fail(formatZodError(parsed.error), 400);

  const v = parsed.data;
  const isStaff = isStaffRole(auth.profile.role);
  const refCode = v.reference_code.replace(/^#/, "").trim().toUpperCase();
  const now = new Date();

  let linkedCustomerId = isStaff ? null : auth.user.id;
  let resolvedItemName = v.item_name;

  // Validate that the referenced invoice or service ticket actually exists, is completed/paid, and within warranty
  if (v.source_type === "Produk") {
    let q = auth.supabase
      .from("sales")
      .select("id, invoice_code, customer_id, customer_name, customer_phone, payment_status, warranty_until, sale_items(product_name)")
      .eq("invoice_code", refCode);
    if (!isStaff) q = q.eq("customer_id", auth.user.id);
    const { data: sale, error: sErr } = await q.maybeSingle();
    if (sErr) return fail(translateDbError(sErr, "Gagal memverifikasi nomor invoice."), 500);
    if (!sale) {
      return fail(
        isStaff
          ? `Nomor invoice ${refCode} tidak ditemukan di sistem.`
          : `Nomor invoice ${refCode} tidak ditemukan pada akun Anda.`,
        404,
      );
    }
    if (sale.payment_status !== "paid") {
      return fail(`Invoice ${refCode} belum berstatus lunas sehingga belum dapat diklaim garansi.`, 400);
    }
    if (!isStaff && sale.warranty_until && new Date(sale.warranty_until) < now) {
      return fail(`Masa garansi untuk invoice ${refCode} sudah berakhir.`, 400);
    }
    if (isStaff && sale.customer_id) linkedCustomerId = sale.customer_id;
    if (!resolvedItemName && sale.sale_items?.[0]?.product_name) {
      resolvedItemName = sale.sale_items[0].product_name;
    }
  } else {
    let q = auth.supabase
      .from("service_tickets")
      .select("id, code, customer_id, customer_name, customer_phone, unit_name, status, warranty_until")
      .eq("code", refCode);
    if (!isStaff) q = q.eq("customer_id", auth.user.id);
    const { data: ticket, error: tErr } = await q.maybeSingle();
    if (tErr) return fail(translateDbError(tErr, "Gagal memverifikasi kode tiket servis."), 500);
    if (!ticket) {
      return fail(
        isStaff
          ? `Kode servis ${refCode} tidak ditemukan di sistem.`
          : `Kode servis ${refCode} tidak ditemukan pada akun Anda.`,
        404,
      );
    }
    if (ticket.status !== "diambil") {
      return fail(`Servis ${refCode} belum selesai/diambil sehingga garansi 30 hari belum aktif.`, 400);
    }
    if (!isStaff && ticket.warranty_until && new Date(ticket.warranty_until) < now) {
      return fail(`Masa garansi servis 30 hari untuk ${refCode} sudah berakhir.`, 400);
    }
    if (isStaff && ticket.customer_id) linkedCustomerId = ticket.customer_id;
    if (!resolvedItemName && ticket.unit_name) resolvedItemName = ticket.unit_name;
  }

  const customerName = isStaff ? v.customer_name || "Pelanggan Walk-in" : auth.profile.full_name || "Pelanggan";
  const customerPhone = isStaff ? v.customer_phone || "" : v.customer_phone || auth.profile.phone || "";

  const { data, error } = await auth.supabase
    .from("warranty_claims")
    .insert({
      customer_id: linkedCustomerId,
      customer_name: customerName,
      customer_phone: customerPhone,
      source_type: v.source_type,
      reference_code: refCode,
      item_name: resolvedItemName,
      issue: v.issue,
      status: "diajukan",
    })
    .select("id, claim_code, customer_id, customer_name, customer_phone, source_type, reference_code, item_name, issue, status, resolution_note, created_at, updated_at")
    .single();

  if (error) return fail(translateDbError(error, "Gagal mengajukan klaim garansi."), 400);

  return ok(
    {
      claim: data,
      message: `Klaim garansi ${data.claim_code} berhasil diajukan.`,
    },
    201,
  );
}
