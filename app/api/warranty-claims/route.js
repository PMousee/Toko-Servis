import { requireAuth } from "../../../src/lib/api/auth.js";
import { isStaffRole } from "../../../src/lib/roles.js";
import { fail, formatZodError, ok, parseJson, translateDbError } from "../../../src/lib/api/http.js";
import { createWarrantyClaimSchema } from "../../../src/lib/api/validators.js";

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const isStaff = isStaffRole(auth.profile.role);
  let query = auth.supabase
    .from("warranty_claims")
    .select("id, claim_code, customer_id, customer_name, customer_phone, source_type, reference_code, item_name, issue, status, resolution_note, created_at, updated_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (!isStaff) {
    query = query.eq("customer_id", auth.user.id);
  }

  const { data, error } = await query;
  if (error) return fail(translateDbError(error, "Gagal memuat data klaim garansi."), 500);

  return ok({ claims: data || [] });
}

export async function POST(request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { data: body, error: jsonError } = await parseJson(request);
  if (jsonError) return fail(jsonError, 400);

  const parsed = createWarrantyClaimSchema.safeParse(body);
  if (!parsed.success) return fail(formatZodError(parsed.error), 400);

  const v = parsed.data;
  const isStaff = isStaffRole(auth.profile.role);
  const customerId = isStaff ? null : auth.user.id;
  const customerName = isStaff ? v.customer_name || "Pelanggan Walk-in" : auth.profile.full_name || "Pelanggan";
  const customerPhone = isStaff ? v.customer_phone || "" : v.customer_phone || auth.profile.phone || "";

  const { data, error } = await auth.supabase
    .from("warranty_claims")
    .insert({
      customer_id: customerId,
      customer_name: customerName,
      customer_phone: customerPhone,
      source_type: v.source_type,
      reference_code: v.reference_code.toUpperCase(),
      item_name: v.item_name,
      issue: v.issue,
      status: "diajukan",
    })
    .select("id, claim_code, customer_id, customer_name, customer_phone, source_type, reference_code, item_name, issue, status, resolution_note, created_at, updated_at")
    .single();

  if (error) return fail(translateDbError(error, "Gagal mengajukan klaim garansi."), 400);

  return ok(
    {
      claim: data,
      message: `Klaim garansi ${data.claim_code} berhasil diajukan.`,
    },
    201,
  );
}
