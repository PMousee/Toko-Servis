import { requireKasirOrAdmin } from "../../../../src/lib/api/auth.js";
import { fail, ok, translateDbError } from "../../../../src/lib/api/http.js";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_SIZE = 5 * 1024 * 1024; // 5MB

export async function POST(request) {
  const auth = await requireKasirOrAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file === "string") {
      return fail("File foto produk wajib dipilih.", 400);
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return fail("Format foto harus JPG, PNG, atau WEBP.", 400);
    }

    if (file.size > MAX_SIZE) {
      return fail("Ukuran foto maksimal 5 MB.", 400);
    }

    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const filePath = `items/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await auth.supabase.storage
      .from("product-photos")
      .upload(filePath, buffer, { contentType: file.type, upsert: false });

    if (uploadError) {
      return fail(translateDbError(uploadError, "Gagal mengunggah foto produk."), 400);
    }

    const { data: pub } = auth.supabase.storage.from("product-photos").getPublicUrl(filePath);
    return ok({ url: pub.publicUrl, path: filePath }, 201);
  } catch (err) {
    return fail(translateDbError(err, "Gagal memproses unggahan foto produk."), 500);
  }
}
