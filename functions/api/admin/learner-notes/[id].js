import { requireAdmin } from "../../../_lib/admin.js";
import { isSameOrigin, json, methodNotAllowed, readJson } from "../../../_lib/http.js";

export async function onRequest({ request, env, params }) {
  if (request.method !== "PATCH") return methodNotAllowed(["PATCH"]);
  if (!isSameOrigin(request)) return json({ error: "Cross-origin request blocked" }, 403);
  const access = await requireAdmin(request, env, ["owner", "admin"]);
  if (!access.ok) return access.response;
  const learnerId = typeof params.id === "string" ? params.id : "";
  if (!/^[0-9a-f-]{36}$/i.test(learnerId)) return json({ error: "Invalid learner identifier." }, 400);
  let body;
  try { body = await readJson(request); } catch (e) { return json({ error: e.message || "Invalid request" }, 400); }
  if (typeof body.notes !== "string" || body.notes.length > 2000) {
    return json({ error: "Notes must be text of no more than 2,000 characters." }, 400);
  }
  const notes = body.notes.trim();
  try {
    const rows = await access.sql`
      with changed as (
        update public.learners
        set notes = ${notes === "" ? null : notes}, updated_at = now()
        where id = ${learnerId}
        returning id
      ), audit as (
        insert into public.admin_audit_log (actor_user_id, action, entity_type, entity_id, details)
        select ${access.user.id}, 'learner.notes_updated', 'learner', id::text,
          jsonb_build_object('role', ${access.role}, 'notes_length', length(${notes}))
        from changed returning id
      )
      select id from changed
    `;
    if (!rows.length) return json({ error: "Learner not found." }, 404);
    return json({ saved: true });
  } catch (e) {
    console.error("Coki learner notes update failed:", e?.message || "unknown error");
    return json({ error: "Unable to save learner notes" }, 503);
  }
}
