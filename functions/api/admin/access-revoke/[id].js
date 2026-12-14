import { requireAdmin } from "../../../_lib/admin.js";
import { isSameOrigin, json, methodNotAllowed, readJson } from "../../../_lib/http.js";

export async function onRequest({ request, env, params }) {
  if (request.method !== "PATCH") return methodNotAllowed(["PATCH"]);
  if (!isSameOrigin(request)) return json({ error: "Cross-origin request blocked" }, 403);
  const access = await requireAdmin(request, env, ["owner", "admin"]);
  if (!access.ok) return access.response;
  const allocationId = typeof params.id === "string" ? params.id : "";
  if (!/^[0-9a-f-]{36}$/i.test(allocationId)) return json({ error: "Invalid allocation identifier." }, 400);
  let body;
  try { body = await readJson(request); } catch (e) { return json({ error: e.message || "Invalid request" }, 400); }
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (reason.length < 3 || reason.length > 240) return json({ error: "Provide a revocation reason (3–240 characters)." }, 400);
  try {
    const rows = await access.sql`
      with changed as (
        update public.learner_access_allocations
        set is_active = false
        where id = ${allocationId} and is_active = true
        returning id, learner_id, daily_minutes, starts_at, ends_at
      ), audit as (
        insert into public.admin_audit_log (actor_user_id, action, entity_type, entity_id, details)
        select ${access.user.id}, 'learner.access_revoked', 'learner_access_allocation', id::text,
          jsonb_build_object('learner_id', learner_id, 'reason', ${reason}, 'role', ${access.role})
        from changed returning id
      )
      select * from changed
    `;
    if (!rows.length) return json({ error: "Active allocation not found; it may already have been revoked." }, 404);
    return json({ allocation: rows[0], revoked: true });
  } catch (e) {
    console.error("Coki access revocation failed:", e?.message || "unknown error");
    return json({ error: "Unable to revoke learner access" }, 503);
  }
}
