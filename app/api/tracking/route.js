import { requireAuth } from "../../../src/lib/api/auth.js";
import { fail, ok, translateDbError } from "../../../src/lib/api/http.js";

export async function GET(request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const q = request.nextUrl.searchParams.get("q")?.trim() || "";
  const queueOnly = request.nextUrl.searchParams.get("queueOnly") === "true";

  if (queueOnly) {
    const { data: count, error } = await auth.supabase.rpc("get_public_queue_count");
    if (error) return fail(translateDbError(error, "Gagal memuat antrian."), 500);
    return ok({ queueCount: Number(count || 0) });
  }

  if (!q) {
    return fail("Masukkan kode servis atau nomor HP.", 400);
  }

  const { data: ticket, error } = await auth.supabase.rpc("lookup_service_ticket", {
    p_query: q,
  });

  if (error) return fail(translateDbError(error, "Gagal melacak tiket servis."), 500);
  if (!ticket) return fail("Unit atau kode servis tidak ditemukan.", 404);

  return ok({ ticket });
}
