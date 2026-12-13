import { requireAdmin } from "../../../_lib/admin.js";
import { isSameOrigin, json, methodNotAllowed, readJson } from "../../../_lib/http.js";

export async function onRequest({ request, env, params }) {
  if (request.method !== "PATCH") return methodNotAllowed(["PATCH"]);
  if (!isSameOrigin(request)) return json({ error: "Cross-origin request blocked" }, 403);
  const access = await requireAdmin(request, env, ["owner", "admin"]);
  if (!access.ok) return access.response;

  let body;
  try {
    body = await readJson(request);
  } catch (error) {
    return json({ error: error.message || "Invalid request" }, 400);
  }

  const learnerId = typeof params.id === "string" ? params.id : "";
  const status = body.status;
  if (!/^[0-9a-f-]{36}$/i.test(learnerId)) return json({ error: "Invalid learner identifier." }, 400);
  if (!["active", "suspended", "completed"].includes(status)) {
    return json({ error: "Status must be active, suspended or completed." }, 400);
  }

  try {
    const rows = await access.sql`
      with changed as (
        update public.learners
        set status = ${status},
            approved_at = case when ${status} = 'active' then coalesce(approved_at, now()) else approved_at end,
            approved_by = case when ${status} = 'active' then ${access.user.id} else approved_by end,
            updated_at = now()
        where id = ${learnerId}
        returning id, learner_number, full_name, status, approved_at, updated_at
      ),
      audit as (
        insert into public.admin_audit_log
          (actor_user_id, action, entity_type, entity_id, details)
        select ${access.user.id}, 'learner.status_changed', 'learner', id::text,
               jsonb_build_object('status', status, 'role', ${access.role})
        from changed
        returning id
      )
      select changed.* from changed
    `;
    if (!rows.length) return json({ error: "Learner not found." }, 404);
    return json({ learner: rows[0] });
  } catch (error) {
    console.error("Coki learner status update failed:", error?.message || "unknown error");
    return json({ error: "Unable to update learner status" }, 503);
  }
}
