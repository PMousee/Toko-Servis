import { requireStaff } from "../../../src/lib/api/auth.js";
import { fail, ok, translateDbError } from "../../../src/lib/api/http.js";

export async function GET() {
  const auth = await requireStaff();
  if (auth.errorResponse) return auth.errorResponse;

  const { data, error } = await auth.supabase
    .from("profiles")
    .select("id, full_name, email, phone, city, role, created_at")
    .eq("role", "pelanggan")
    .order("created_at", { ascending: false });

  if (error) return fail(translateDbError(error, "Gagal memuat data pelanggan."), 500);

  return ok({ customers: data || [] });
}
