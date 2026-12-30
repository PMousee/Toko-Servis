import { z } from "zod";
import { getAuthContext, requireAuth } from "../../../../src/lib/api/auth.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../../src/lib/api/http.js";

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  city: z.string().trim().max(80).optional(),
  address: z.string().trim().max(300).optional(),
});

export async function GET() {
  try {
    const { profile } = await getAuthContext();
    if (!profile) {
      return ok({ user: null });
    }
    return ok({
      user: {
        id: profile.id,
        name: profile.full_name,
        email: profile.email,
        phone: profile.phone || "",
        city: profile.city || "Bandung",
        address: profile.address || "",
        role: profile.role,
      },
    });
  } catch (err) {
    console.error("[GET /api/auth/me]", err);
    return fail(translateDbError(err, "Gagal memeriksa sesi."), 500);
  }
}

export async function PATCH(request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) return fail(formatZodError(parsed.error), 400);

  const patch = {};
  if (parsed.data.name !== undefined) patch.full_name = parsed.data.name;
  if (parsed.data.phone !== undefined) patch.phone = parsed.data.phone;
  if (parsed.data.city !== undefined) patch.city = parsed.data.city;
  if (parsed.data.address !== undefined) patch.address = parsed.data.address;

  const { data, error } = await auth.supabase
    .from("profiles")
    .update(patch)
    .eq("id", auth.user.id)
    .select("id, full_name, email, phone, city, address, role")
    .single();

  if (error) return fail(translateDbError(error, "Gagal memperbarui profil."), 400);

  return ok({
    user: {
      id: data.id,
      name: data.full_name,
      email: data.email,
      phone: data.phone || "",
      city: data.city || "Bandung",
      address: data.address || "",
      role: data.role,
    },
  });
}
