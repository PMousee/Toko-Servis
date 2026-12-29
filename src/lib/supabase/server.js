import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import WebSocketNode from "ws";

const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days persistent session (Shopee-style auto-login)

function getRealtimeTransport() {
  return typeof globalThis.WebSocket !== "undefined" ? globalThis.WebSocket : WebSocketNode;
}

export function normalizeCookieOptions(options = {}) {
  const isDeleting = options.maxAge === 0 || options.expires?.getTime?.() === 0;
  const isHttpsProduction =
    process.env.VERCEL === "1" ||
    process.env.FORCE_SECURE_COOKIES === "true" ||
    Boolean(process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://"));

  return {
    ...options,
    path: options.path || "/",
    httpOnly: true,
    sameSite: options.sameSite || "lax",
    secure: isHttpsProduction,
    ...(isDeleting ? { maxAge: 0 } : { maxAge: options.maxAge ?? SESSION_MAX_AGE }),
  };
}

export async function createClient() {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error("Variabel lingkungan Supabase belum dikonfigurasi (.env.local).");
  }

  return createServerClient(url, key, {
    realtime: { transport: getRealtimeTransport() },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, normalizeCookieOptions(options));
          });
        } catch {
          // Called from a Server Component where setting cookies is not allowed;
          // proxy.js refreshes sessions on every request.
        }
      },
    },
  });
}
