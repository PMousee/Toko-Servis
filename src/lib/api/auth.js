import { createClient } from "../supabase/server.js";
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
    .select("id, full_name, email, phone, city, role, created_at")
    .eq("id", user.id)
    .maybeSingle();

  const resolvedProfile = profile || {
    id: user.id,
    full_name: user.user_metadata?.full_name || user.email?.split("@")[0] || "Pengguna",
    email: user.email || "",
    phone: user.user_metadata?.phone || "",
    city: "Bandung",
    role: user.app_metadata?.role === "admin" ? "admin" : user.app_metadata?.role === "teknisi" ? "teknisi" : "pelanggan",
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

export async function requireStaff() {
  const ctx = await requireAuth();
  if (ctx.errorResponse) return ctx;
  if (!["admin", "teknisi"].includes(ctx.profile.role)) {
    return { errorResponse: fail("Akses ditolak: khusus admin atau teknisi.", 403) };
  }
  return ctx;
}

export async function requireAdmin() {
  const ctx = await requireAuth();
  if (ctx.errorResponse) return ctx;
  if (ctx.profile.role !== "admin") {
    return { errorResponse: fail("Akses ditolak: khusus admin.", 403) };
  }
  return ctx;
}
