import { requireAdmin } from "../../_lib/admin.js";
import { json, methodNotAllowed } from "../../_lib/http.js";
export async function onRequest({ request, env }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  const access = await requireAdmin(request, env, ["owner", "admin"]);
  if (!access.ok) return access.response;
  try {
    const url = new URL(request.url);
    const action = (url.searchParams.get("action") || "").trim().slice(0, 80) || null;
    const rows = await access.sql`
      select a.id, a.actor_user_id, u.email as actor_email, a.action,
        a.entity_type, a.entity_id, a.details, a.created_at
      from public.admin_audit_log a
      left join neon_auth."user" u on u.id = a.actor_user_id
      where (${action}::text is null or a.action ilike '%' || ${action} || '%')
      order by a.created_at desc limit 200
    `;
    return json({ events: rows, limit: 200 });
  } catch (e) {
    console.error("Coki audit log lookup failed:", e?.message || "unknown error");
    return json({ error: "Unable to load audit history" }, 503);
  }
}
