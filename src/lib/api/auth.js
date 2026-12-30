import { createClient } from "../supabase/server.js";
import { ADMIN_ROLES, KASIR_ROLES, normalizeRole, SERVICE_ROLES, STAFF_ROLES } from "../roles.js";
import { fail } from "./http.js";

export async function getAuthContext() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { supabase, user: null, profile: null };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, email, phone, city, address, role, created_at")
    .eq("id", user.id)
    .maybeSingle();

  const resolvedProfile = profile || {
    id: user.id,
    full_name: user.user_metadata?.full_name || user.email?.split("@")[0] || "Pengguna",
    email: user.email || "",
    phone: user.user_metadata?.phone || "",
    city: "Bandung",
    address: "",
    role: normalizeRole(user.app_metadata?.role),
  };

  return { supabase, user, profile: resolvedProfile };
}

export async function requireAuth() {
  const ctx = await getAuthContext();
  if (!ctx.user || !ctx.profile) {
    return { errorResponse: fail("Sesi tidak ditemukan. Silakan login terlebih dahulu.", 401) };
  }
  return { ...ctx, errorResponse: null };
}

export async function requireRoles(allowedRoles, errorMessage = "Akses ditolak untuk peran akun Anda.") {
  const ctx = await requireAuth();
  if (ctx.errorResponse) return ctx;
  if (!allowedRoles.includes(ctx.profile.role)) {
    return { errorResponse: fail(errorMessage, 403) };
  }
  return ctx;
}

export async function requireStaff() {
  return requireRoles(STAFF_ROLES, "Akses ditolak: khusus staf NexService.");
}

export async function requireAdmin() {
  return requireRoles(ADMIN_ROLES, "Akses ditolak: khusus Super Admin atau Admin.");
}

export async function requireSuperAdmin() {
  return requireRoles(["super_admin"], "Akses ditolak: khusus Super Admin.");
}

export async function requireKasirOrAdmin() {
  return requireRoles(KASIR_ROLES, "Akses ditolak: khusus Super Admin, Admin, atau Kasir.");
}

export async function requireTeknisiOrAdmin() {
  return requireRoles(SERVICE_ROLES, "Akses ditolak: khusus Super Admin, Admin, atau Teknisi.");
}
