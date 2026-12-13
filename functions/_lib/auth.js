import { createRemoteJWKSet, jwtVerify } from "jose";

export async function getAuthenticatedUser(request, env) {
  const authorization = request.headers.get("Authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return { ok: false, status: 401, error: "Sign in required" };
  if (!env.NEON_AUTH_BASE_URL || !env.NEON_AUTH_JWKS_URL) {
    return { ok: false, status: 503, error: "Authentication is not configured" };
  }

  try {
    const issuer = env.NEON_AUTH_BASE_URL.replace(/\/+$/, "");
    const jwks = createRemoteJWKSet(new URL(env.NEON_AUTH_JWKS_URL));
    const { payload } = await jwtVerify(match[1], jwks, {
      issuer,
      algorithms: ["EdDSA"]
    });
    if (typeof payload.sub !== "string" || !payload.sub) {
      return { ok: false, status: 401, error: "Invalid authentication token" };
    }
    return {
      ok: true,
      user: {
        id: payload.sub,
        email: typeof payload.email === "string" ? payload.email : null,
        name: typeof payload.name === "string" ? payload.name : null
      }
    };
  } catch {
    return { ok: false, status: 401, error: "Session expired or invalid" };
  }
}
