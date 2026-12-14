function makeTarget(base, path, search) {
  const cleanBase = base.replace(/\/+$/, "");
  const cleanPath = (path || "").split("/").filter(Boolean).map(encodeURIComponent).join("/");
  return cleanBase + (cleanPath ? "/" + cleanPath : "") + search;
}

export async function onRequest({ request, env, params }) {
  if (!env.NEON_AUTH_BASE_URL) return new Response("Authentication is not configured", { status: 503 });
  const path = Array.isArray(params.path) ? params.path.join("/") : (params.path || "");
  const incoming = new URL(request.url);
  const target = makeTarget(env.NEON_AUTH_BASE_URL, path, incoming.search);
  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.set("x-forwarded-host", incoming.host);
  headers.set("x-forwarded-proto", incoming.protocol.replace(":", ""));
  const init = {
    method: request.method,
    headers,
    redirect: "manual"
  };
  if (request.method !== "GET" && request.method !== "HEAD") init.body = request.body;
  try {
    const upstream = await fetch(target, init);
    const responseHeaders = new Headers(upstream.headers);
    responseHeaders.delete("access-control-allow-origin");
    responseHeaders.delete("access-control-allow-credentials");
    responseHeaders.set("cache-control", "no-store");
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders
    });
  } catch (error) {
    console.error("Coki auth proxy failed:", error?.message || "unknown error");
    return new Response(JSON.stringify({ error: "Authentication service unavailable" }), {
      status: 503,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
    });
  }
}
