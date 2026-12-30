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
  const next = sanitizeNext(searchParams.get("next"));

  const oauthError = searchParams.get("error") || searchParams.get("error_code");
  if (oauthError) {
    const code = oauthError === "access_denied" ? "oauth_cancelled" : "auth_callback_failed";
    return NextResponse.redirect(`${baseUrl}/?auth_error=${encodeURIComponent(code)}`);
  }

  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");

  try {
    const supabase = await createClient();

    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${baseUrl}${next}`);
      }
    } else if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
      if (!error) {
        const destination = type === "recovery" && next === "/" ? "/reset-password" : next;
        return NextResponse.redirect(`${baseUrl}${destination}`);
      }
    }
  } catch (err) {
    console.error("[GET /auth/callback]", err);
  }

  return NextResponse.redirect(`${baseUrl}/?auth_error=link_invalid`);
}
