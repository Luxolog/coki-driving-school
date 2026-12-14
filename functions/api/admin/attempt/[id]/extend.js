import { requireAdmin } from "../../../../_lib/admin.js";
import { isSameOrigin, json, methodNotAllowed, readJson } from "../../../../_lib/http.js";
export async function onRequest({ request, env, params }) {
  if (request.method !== "POST") return methodNotAllowed(["POST"]);
  if (!isSameOrigin(request)) return json({ error: "Cross-origin request blocked" }, 403);
  const access = await requireAdmin(request, env, ["owner", "admin"]);
  if (!access.ok) return access.response;
  const id = typeof params.id === "string" ? params.id : "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Invalid attempt." }, 400);
  let body;
  try { body = await readJson(request); } catch (e) { return json({ error: e.message || "Invalid request" }, 400); }
  const minutes = Number(body.minutes);
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 120) return json({ error: "Extension must be between 1 and 120 minutes." }, 400);
  if (reason.length < 3 || reason.length > 240) return json({ error: "Provide a reason (3–240 characters)." }, 400);
  try {
    const rows = await access.sql`
      with changed as (
        update public.assessment_attempts
        set deadline_at = greatest(deadline_at, now()) + make_interval(mins => ${minutes})
        where id = ${id} and status = 'in_progress' and deadline_at > now()
        returning id, deadline_at, learner_id
      ), audit as (
        insert into public.admin_audit_log (actor_user_id, action, entity_type, entity_id, details)
        select ${access.user.id}, 'assessment.deadline_extended', 'attempt', id::text,
          jsonb_build_object('minutes_added', ${minutes}, 'reason', ${reason}, 'role', ${access.role})
        from changed returning id
      ) select * from changed
    `;
    if (!rows.length) return json({ error: "Active attempt not found." }, 404);
    return json({ attempt: rows[0], minutesAdded: minutes, reason });
  } catch (e) {
    console.error("Coki attempt extension failed:", e?.message || "unknown error");
    return json({ error: "Unable to extend assessment deadline" }, 503);
  }
}
