import { createClient } from "../../../../src/lib/supabase/server.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../../src/lib/api/http.js";
import { registerSchema } from "../../../../src/lib/api/validators.js";

export async function POST(request) {
  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return fail(formatZodError(parsed.error), 400);
  }

  try {
    const supabase = await createClient();
    const { name, email, password, phone } = parsed.data;

    const { data, error } = await supabase.rpc("register_customer", {
      p_full_name: name,
      p_email: email,
      p_password: password,
      p_phone: phone || "",
    });

    if (error) {
      const msg = translateDbError(error, "Gagal mendaftarkan akun.");
      const status = msg.includes("sudah terdaftar") ? 409 : 400;
      return fail(msg, status);
    }

    return ok(
      {
        message: "Pendaftaran berhasil! Silakan masuk dengan akun Anda.",
        user: {
          id: data.id,
          name: data.full_name,
          email: data.email,
          phone: data.phone || "",
          role: data.role,
        },
      },
      201,
    );
  } catch (err) {
    return fail(translateDbError(err, "Gagal mendaftarkan akun."), 500);
  }
}
