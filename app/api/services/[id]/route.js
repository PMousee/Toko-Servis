import { requireAdmin, requireAuth, requireTeknisiOrAdmin } from "../../../../src/lib/api/auth.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../../src/lib/api/http.js";
import { mapServiceTicketForAdmin, STEP_TO_STATUS } from "../../../../src/lib/api/mappers.js";
import { updateServiceSchema } from "../../../../src/lib/api/validators.js";

async function findTicket(supabase, rawId) {
  const isNumeric = /^\d+$/.test(rawId);
  let query = supabase.from("service_tickets").select("*, service_ticket_items(*), service_status_logs(*)");
  query = isNumeric ? query.eq("id", Number(rawId)) : query.eq("code", rawId.toUpperCase());
  return await query.maybeSingle();
}

export async function GET(_request, { params }) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  const { data: ticket, error } = await findTicket(auth.supabase, id);
  if (error) return fail(translateDbError(error, "Gagal memuat detail servis."), 500);
  if (!ticket) return fail("Tiket servis tidak ditemukan.", 404);

  return ok({ ticket: mapServiceTicketForAdmin(ticket) });
}

export async function PATCH(request, { params }) {
  const auth = await requireTeknisiOrAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  const { data: existing, error: findError } = await findTicket(auth.supabase, id);
  if (findError) return fail(translateDbError(findError, "Gagal mencari tiket."), 500);
  if (!existing) return fail("Tiket servis tidak ditemukan.", 404);

  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = updateServiceSchema.safeParse(body);
  if (!parsed.success) return fail(formatZodError(parsed.error), 400);

  const v = parsed.data;
  const nextStatus = v.status ?? (v.step !== undefined ? STEP_TO_STATUS[v.step] : undefined);
  const ticketChannel = existing.channel || "walk_in";

  if (
    existing.status === "menunggu_persetujuan" &&
    (nextStatus === "dikerjakan" || nextStatus === "dibatalkan") &&
    ticketChannel === "online"
  ) {
    return fail(
      "Tiket booking servis online hanya dapat disetujui atau ditolak langsung oleh pelanggan melalui aplikasi.",
      403,
    );
  }

  const patch = {};

  if (nextStatus) patch.status = nextStatus;
  if (nextStatus === "siap_diambil") patch.completed_at = new Date().toISOString();
  if (v.diagnosis_work !== undefined) patch.diagnosis_work = v.diagnosis_work;
  if (v.part_type !== undefined) patch.part_type = v.part_type;
  if (v.final_cost !== undefined) patch.final_cost = v.final_cost;
  if (v.complaint !== undefined) patch.complaint = v.complaint;
  if (v.unit_name !== undefined) patch.unit_name = v.unit_name;
  if (v.customer_name !== undefined) patch.customer_name = v.customer_name;
  if (v.customer_phone !== undefined) patch.customer_phone = v.customer_phone;
  if (v.photo_url !== undefined) patch.photo_url = v.photo_url;
  if (v.photo_note !== undefined) patch.photo_note = v.photo_note;
  if (v.return_delivery_method !== undefined) {
    patch.return_delivery_method = v.return_delivery_method;
    if (v.return_delivery_method === "Ambil di Tempat") {
      patch.return_address = "";
    }
  }
  if (v.return_address !== undefined && patch.return_delivery_method !== "Ambil di Tempat") {
    patch.return_address = v.return_address;
  }
  if (v.preferred_payment_method !== undefined) {
    patch.preferred_payment_method = v.preferred_payment_method;
  }

  const effectiveReturnDelivery = patch.return_delivery_method ?? existing.return_delivery_method ?? "";
  const effectiveReturnAddr = patch.return_address ?? existing.return_address ?? "";
  const effectivePayMethod = patch.preferred_payment_method ?? existing.preferred_payment_method ?? "";
  if (
    (effectiveReturnDelivery === "Antar Kurir NexService" || effectiveReturnDelivery === "Kirim via Ekspedisi") &&
    (v.return_delivery_method !== undefined || v.return_address !== undefined) &&
    effectiveReturnAddr.trim().length < 5
  ) {
    return fail("Alamat pengiriman unit selesai wajib diisi lengkap untuk kurir atau ekspedisi.", 400);
  }
  if (effectiveReturnDelivery === "Kirim via Ekspedisi" && effectivePayMethod === "Tunai") {
    return fail("Pengiriman via ekspedisi hanya mendukung pembayaran Transfer atau QRIS.", 400);
  }

  if (v.technician_name !== undefined) {
    patch.technician_name = v.technician_name;
    const { data: tech } = await auth.supabase
      .from("technicians")
      .select("id")
      .ilike("name", v.technician_name)
      .maybeSingle();
    if (tech) patch.technician_id = tech.id;
  }

  if (Object.keys(patch).length > 0) {
    const { error: updateError } = await auth.supabase
      .from("service_tickets")
      .update(patch)
      .eq("id", existing.id);

    if (updateError) return fail(translateDbError(updateError, "Gagal memperbarui tiket servis."), 400);
  }

  // Sync line items if explicitly provided OR auto-record diagnosis work item when moving to approval
  if (Array.isArray(v.items) && v.items.length > 0) {
    await auth.supabase.from("service_ticket_items").delete().eq("ticket_id", existing.id);
    await auth.supabase.from("service_ticket_items").insert(
      v.items.map((item) => ({
        ticket_id: existing.id,
        label: item.label,
        amount: item.amount,
      })),
    );
  } else if (nextStatus === "menunggu_persetujuan" && v.diagnosis_work && v.final_cost !== undefined) {
    await auth.supabase.from("service_ticket_items").delete().eq("ticket_id", existing.id);
    await auth.supabase.from("service_ticket_items").insert({
      ticket_id: existing.id,
      label: v.diagnosis_work,
      amount: v.final_cost,
    });
  }

  // Write status audit log
  if (nextStatus && (nextStatus !== existing.status || v.note)) {
    const defaultNotes = {
      diterima: "Unit diterima di toko",
      dicek_teknisi: `Unit mulai dicek oleh Teknisi ${v.technician_name || existing.technician_name || "-"}`,
      menunggu_persetujuan: `Diagnosa selesai, menunggu persetujuan biaya Rp ${(v.final_cost ?? existing.final_cost ?? 0).toLocaleString("id-ID")}`,
      dikerjakan:
        ticketChannel === "walk_in"
          ? `Pelanggan (datang ke toko) menyetujui biaya perbaikan${effectiveReturnDelivery ? ` (${effectiveReturnDelivery}${effectivePayMethod ? ` · ${effectivePayMethod}` : ""})` : ""}`
          : "Biaya disetujui, unit mulai dikerjakan",
      siap_diambil: "Perbaikan selesai, unit siap diambil di toko",
      diambil: "Unit telah diserahkan ke pelanggan",
      dibatalkan:
        ticketChannel === "walk_in"
          ? "Pelanggan (datang ke toko) menolak biaya perbaikan"
          : "Perbaikan dibatalkan / ditolak pelanggan",
    };

    await auth.supabase.from("service_status_logs").insert({
      ticket_id: existing.id,
      status: nextStatus,
      note: v.note || defaultNotes[nextStatus] || "Status diperbarui",
      actor_id: auth.user.id,
    });
  }

  const { data: updated, error: reloadError } = await findTicket(auth.supabase, String(existing.id));
  if (reloadError || !updated) {
    return fail("Tiket diperbarui, gagal memuat ulang detail.", 500);
  }

  return ok({
    ticket: mapServiceTicketForAdmin(updated),
    message: "Status servis berhasil diperbarui.",
  });
}

export async function DELETE(_request, { params }) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  const { data: existing, error: findError } = await findTicket(auth.supabase, id);
  if (findError) return fail(translateDbError(findError, "Gagal mencari tiket."), 500);
  if (!existing) return fail("Tiket servis tidak ditemukan.", 404);

  const { error } = await auth.supabase.from("service_tickets").delete().eq("id", existing.id);
  if (error) return fail(translateDbError(error, "Gagal menghapus tiket servis."), 400);

  return ok({ ok: true, id: existing.id, code: existing.code, message: `Tiket ${existing.code} berhasil dihapus.` });
}
