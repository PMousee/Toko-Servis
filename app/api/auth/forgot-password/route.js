import { createClient } from "../../../../src/lib/supabase/server.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../../src/lib/api/http.js";
import { forgotPasswordSchema } from "../../../../src/lib/api/validators.js";

function getAppOrigin(request) {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  if (forwardedHost && process.env.NODE_ENV !== "development") {
    return `${forwardedProto}://${forwardedHost}`;
  }
  return new URL(request.url).origin;
}

export async function POST(request) {
  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return fail(formatZodError(parsed.error), 400);
  }

  try {
    const supabase = await createClient();
    const origin = getAppOrigin(request);
    const { email } = parsed.data;

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/auth/callback?next=/reset-password`,
    });

    if (error) {
      const msg = translateDbError(error, "Gagal mengirim tautan reset kata sandi.");
      const status = msg.includes("Terlalu banyak") ? 429 : 400;
      return fail(msg, status);
    }

    return ok({
      ok: true,
      message:
        "Jika email terdaftar, tautan reset kata sandi sudah dikirim ke kotak masuk (atau folder Spam) Anda.",
    });
  } catch (err) {
    return fail(translateDbError(err, "Gagal mengirim tautan reset kata sandi."), 500);
  }
}
