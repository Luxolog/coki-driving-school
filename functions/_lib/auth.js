export async function getAuthenticatedUser(request, env) {
  if (!env.NEON_AUTH_BASE_URL) {
    return { ok: false, status: 503, error: "Authentication is not configured" };
  }
  const cookie = request.headers.get("Cookie");
  if (!cookie) return { ok: false, status: 401, error: "Sign in required" };

  const base = env.NEON_AUTH_BASE_URL.replace(/\/+$/, "");
  const response = await fetch(`${base}/get-session`, {
    method: "GET",
    headers: { cookie, accept: "application/json" },
    redirect: "manual"
  });
  if (!response.ok) {
    return { ok: false, status: response.status === 401 ? 401 : 502, error: "Unable to verify session" };
  }

  const session = await response.json().catch(() => null);
  const user = session?.user;
  if (!user?.id) return { ok: false, status: 401, error: "Sign in required" };
  return { ok: true, user };
}
