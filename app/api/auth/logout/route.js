import { createClient } from "../../../../src/lib/supabase/server.js";
import { fail, ok, translateDbError } from "../../../../src/lib/api/http.js";

export async function POST() {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut();
    if (error) {
      return fail(translateDbError(error, "Gagal keluar dari akun."), 500);
    }
    return ok({ ok: true, message: "Berhasil keluar." });
  } catch (err) {
    return fail(translateDbError(err, "Gagal keluar dari akun."), 500);
  }
}
