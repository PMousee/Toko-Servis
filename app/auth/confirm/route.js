import { NextResponse } from "next/server";
import { createClient } from "../../../src/lib/supabase/server.js";

function resolveBaseUrl(request, origin) {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  if (forwardedHost && process.env.NODE_ENV !== "development") {
    return `${forwardedProto}://${forwardedHost}`;
  }
  return origin;
}

function sanitizeNext(rawNext) {
  if (!rawNext || typeof rawNext !== "string") return "/";
  if (!rawNext.startsWith("/") || rawNext.startsWith("//")) return "/";
  return rawNext;
}

export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const baseUrl = resolveBaseUrl(request, origin);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const rawNext = searchParams.get("next");
  const next = sanitizeNext(rawNext || (type === "recovery" ? "/reset-password" : "/"));

  if (tokenHash && type) {
    try {
      const supabase = await createClient();
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
      if (!error) {
        return NextResponse.redirect(`${baseUrl}${next}`);
      }
    } catch (err) {
      console.error("[GET /auth/confirm]", err);
    }
  }

  return NextResponse.redirect(`${baseUrl}/?auth_error=link_invalid`);
}
