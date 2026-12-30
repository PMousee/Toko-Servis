import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import WebSocketNode from "ws";
import { normalizeCookieOptions } from "./server.js";

function getRealtimeTransport() {
  return typeof globalThis.WebSocket !== "undefined" ? globalThis.WebSocket : WebSocketNode;
}

function getAllowedOrigins() {
  const raw = process.env.ALLOWED_ORIGINS || "";
  return raw
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

function applyCorsHeaders(request, response) {
  const origin = request.headers.get("origin");
  if (!origin) return response;

  const allowed = getAllowedOrigins();
  const sameOrigin = origin === request.nextUrl.origin;
  if (sameOrigin || allowed.includes(origin)) {
    response.headers.set("Access-Control-Allow-Origin", origin);
    response.headers.set("Access-Control-Allow-Credentials", "true");
    response.headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    response.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
    response.headers.set("Vary", "Origin");
  }
  return response;
}

export async function updateSession(request) {
  if (request.method === "OPTIONS" && request.nextUrl.pathname.startsWith("/api/")) {
    return applyCorsHeaders(request, new NextResponse(null, { status: 204 }));
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return applyCorsHeaders(request, NextResponse.next({ request }));
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    realtime: { transport: getRealtimeTransport() },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, normalizeCookieOptions(options));
        });
        if (headers) {
          Object.entries(headers).forEach(([k, v]) => {
            supabaseResponse.headers.set(k, v);
          });
        }
      },
    },
  });

  // Automatically verifies & refreshes expired JWT using the persistent refresh token cookie
  const { error } = await supabase.auth.getClaims();

  // Clear dead/revoked refresh token cookies so stale browsers don't loop on AuthApiError
  if (error?.code === "refresh_token_not_found" || error?.code === "session_not_found") {
    request.cookies.getAll().forEach(({ name }) => {
      if (name.startsWith("sb-")) {
        supabaseResponse.cookies.set(name, "", normalizeCookieOptions({ maxAge: 0 }));
      }
    });
  }

  return applyCorsHeaders(request, supabaseResponse);
}
