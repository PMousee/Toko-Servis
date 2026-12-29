import { createClient } from "../../../../src/lib/supabase/server.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../../src/lib/api/http.js";
import { loginSchema } from "../../../../src/lib/api/validators.js";

export async function POST(request) {
  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return fail(formatZodError(parsed.error), 400);
  }

  try {
    const supabase = await createClient();
    const { email, password } = parsed.data;

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data?.user) {
      return fail(translateDbError(error, "Email atau kata sandi salah."), 401);
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, full_name, email, phone, city, role")
      .eq("id", data.user.id)
      .maybeSingle();

    const user = {
      id: data.user.id,
      name: profile?.full_name || data.user.user_metadata?.full_name || email.split("@")[0],
      email: profile?.email || data.user.email || email,
      phone: profile?.phone || data.user.user_metadata?.phone || "",
      city: profile?.city || "Bandung",
      role:
        profile?.role ||
        (data.user.app_metadata?.role === "admin"
          ? "admin"
          : data.user.app_metadata?.role === "teknisi"
            ? "teknisi"
            : "pelanggan"),
    };

    return ok({ user, message: "Berhasil masuk." });
  } catch (err) {
    return fail(translateDbError(err, "Gagal memproses login."), 500);
  }
}
