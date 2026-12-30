import { createClient } from "../../../../../src/lib/supabase/server.js";
import { fail, ok, translateDbError } from "../../../../../src/lib/api/http.js";

function getAppOrigin(request) {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  if (forwardedHost && process.env.NODE_ENV !== "development") {
    return `${forwardedProto}://${forwardedHost}`;
  }
  return new URL(request.url).origin;
}

async function isGoogleProviderEnabled() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return false;
  try {
    const res = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: key },
      cache: "no-store",
    });
    if (!res.ok) return true; // Fall back to Supabase redirect if settings endpoint is temporarily unavailable
    const settings = await res.json();
    return Boolean(settings?.external?.google);
  } catch {
    return true;
  }
}

export async function POST(request) {
  try {
    const enabled = await isGoogleProviderEnabled();
    if (!enabled) {
      return fail(
        "Login dengan Google belum diaktifkan di Supabase Dashboard (Authentication -> Providers -> Google). Hubungi admin untuk memasukkan Google Client ID & Secret.",
        503,
      );
    }

    const supabase = await createClient();
    const origin = getAppOrigin(request);
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${origin}/auth/callback`,
        queryParams: {
          prompt: "select_account",
        },
      },
    });

    if (error || !data?.url) {
      return fail(translateDbError(error, "Gagal memulai login dengan Google."), 400);
    }

    return ok({ url: data.url });
  } catch (err) {
    return fail(translateDbError(err, "Gagal memulai login dengan Google."), 500);
  }
}
