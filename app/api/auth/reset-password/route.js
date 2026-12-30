import { requireAuth } from "../../../../src/lib/api/auth.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../../src/lib/api/http.js";
import { resetPasswordSchema } from "../../../../src/lib/api/validators.js";

export async function POST(request) {
  const auth = await requireAuth();
  if (auth.errorResponse) {
    return fail("Tautan reset kata sandi tidak valid atau sudah kedaluwarsa. Silakan minta tautan baru.", 401);
  }

  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return fail(formatZodError(parsed.error), 400);
  }

  try {
    const { error } = await auth.supabase.auth.updateUser({
      password: parsed.data.password,
    });

    if (error) {
      return fail(translateDbError(error, "Gagal memperbarui kata sandi."), 400);
    }

    return ok({
      ok: true,
      message: "Kata sandi berhasil diperbarui! Anda kini dapat menggunakan kata sandi baru.",
    });
  } catch (err) {
    return fail(translateDbError(err, "Gagal memperbarui kata sandi."), 500);
  }
}
