import { requireAuth } from "../../../../src/lib/api/auth.js";
import { ok } from "../../../../src/lib/api/http.js";

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const {
    data: { session },
  } = await auth.supabase.auth.getSession();

  return ok({
    accessToken: session?.access_token || null,
    expiresAt: session?.expires_at || null,
  });
}
