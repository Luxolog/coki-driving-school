export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "same-origin",
      ...headers
    }
  });
}

export function methodNotAllowed(allowed) {
  return json({ error: "Method not allowed" }, 405, { allow: allowed.join(", ") });
}

export function isSameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

export async function readJson(request) {
  const type = request.headers.get("content-type") || "";
  if (!type.toLowerCase().includes("application/json")) {
    throw new Error("Content-Type must be application/json");
  }
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 12_000) throw new Error("Request body is too large");
  return request.json();
}
