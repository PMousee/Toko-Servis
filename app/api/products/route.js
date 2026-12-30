import { requireAuth, requireKasirOrAdmin } from "../../../src/lib/api/auth.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../src/lib/api/http.js";
import { mapProductForFrontend } from "../../../src/lib/api/mappers.js";
import { createProductSchema } from "../../../src/lib/api/validators.js";
import { isStaffRole } from "../../../src/lib/roles.js";

function toSlug(name) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `${base || "produk"}-${Date.now().toString(36)}`;
}

export async function GET(request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const searchParams = request.nextUrl.searchParams;
  const storefrontOnly = searchParams.get("storefront") === "true";
  const category = searchParams.get("category");
  const search = searchParams.get("search")?.trim();

  let query = auth.supabase.from("products").select("*").order("id", { ascending: true });

  if (storefrontOnly) {
    query = query.eq("show_in_storefront", true);
  }
  if (category && ["HP", "Laptop", "Aksesoris", "Sparepart"].includes(category)) {
    query = query.eq("category", category);
  }
  if (search) {
    query = query.or(`name.ilike.%${search}%,spec.ilike.%${search}%`);
  }

  const { data, error } = await query;
  if (error) return fail(translateDbError(error, "Gagal memuat daftar produk."), 500);

  const includeCost = isStaffRole(auth.profile?.role);
  return ok({ products: (data || []).map((p) => mapProductForFrontend(p, { includeCost })) });
}

export async function POST(request) {
  const auth = await requireKasirOrAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = createProductSchema.safeParse(body);
  if (!parsed.success) return fail(formatZodError(parsed.error), 400);

  const v = parsed.data;
  const condition = v.spec.toLowerCase().includes("second") ? "Second" : v.condition;
  const warrantyMonths = v.warranty_months ?? (condition === "Baru" ? 12 : 3);
  const warrantyLabel =
    v.warranty_label || (condition === "Baru" ? `Garansi Resmi ${warrantyMonths} Bulan` : `Garansi Toko ${warrantyMonths} Bulan`);
  const showInStorefront = v.show_in_storefront ?? ["HP", "Laptop"].includes(v.category);
  const images = {
    front: v.images?.front ?? v.image_url ?? "",
    side: v.images?.side ?? "",
    back: v.images?.back ?? "",
  };
  const primaryImageUrl = images.front || images.side || images.back || v.image_url || "";

  const { data, error } = await auth.supabase
    .from("products")
    .insert({
      slug: toSlug(v.name),
      category: v.category,
      name: v.name,
      spec: v.spec,
      description: v.description || v.spec,
      condition,
      price: v.price,
      cost_price: v.cost_price ?? Math.round(v.price * 0.75),
      stock: v.stock,
      warranty_label: warrantyLabel,
      warranty_months: warrantyMonths,
      show_in_storefront: showInStorefront,
      image_url: primaryImageUrl,
      images,
    })
    .select("*")
    .single();

  if (error) return fail(translateDbError(error, "Gagal menambahkan produk."), 400);

  if (v.stock > 0) {
    await auth.supabase.from("stock_movements").insert({
      product_id: data.id,
      movement_type: "in",
      quantity_delta: v.stock,
      stock_after: v.stock,
      note: "Stok awal produk baru",
      created_by: auth.user.id,
    });
  }

  return ok({ product: mapProductForFrontend(data, { includeCost: true }), message: "Produk berhasil ditambahkan." }, 201);
}
