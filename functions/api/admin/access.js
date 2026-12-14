import { requireAdmin } from "../../_lib/admin.js";
import { isSameOrigin, json, methodNotAllowed, readJson } from "../../_lib/http.js";

export async function onRequest({ request, env }) {
  if (request.method !== "POST") return methodNotAllowed(["POST"]);
  if (!isSameOrigin(request)) return json({ error: "Cross-origin request blocked" }, 403);
  const access = await requireAdmin(request, env, ["owner", "admin"]);
  if (!access.ok) return access.response;

  let body;
  try {
    body = await readJson(request);
  } catch (error) {
    return json({ error: error.message || "Invalid request" }, 400);
  }

  const learnerId = typeof body.learnerId === "string" ? body.learnerId : "";
  const dailyMinutes = Number(body.dailyMinutes);
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  const endsAt = body.endsAt ? new Date(body.endsAt) : null;
  if (!/^[0-9a-f-]{36}$/i.test(learnerId)) return json({ error: "Select a valid learner." }, 400);
  if (!Number.isInteger(dailyMinutes) || dailyMinutes < 1 || dailyMinutes > 1440) {
    return json({ error: "Daily minutes must be between 1 and 1440." }, 400);
  }
  if (reason.length < 3 || reason.length > 240) return json({ error: "Provide an allocation reason (3–240 characters)." }, 400);
  if (body.endsAt && (!endsAt || Number.isNaN(endsAt.getTime()) || endsAt <= new Date())) {
    return json({ error: "The allocation end date must be in the future." }, 400);
  }

  try {
    const rows = await access.sql`
      with target as (
        select id from public.learners where id = ${learnerId} and status = 'active'
      ),
      disabled as (
        update public.learner_access_allocations
        set is_active = false
        where learner_id in (select id from target) and is_active = true
        returning id
      ),
      allocation as (
        insert into public.learner_access_allocations
          (learner_id, daily_minutes, ends_at, reason, allocated_by)
        select target.id, ${dailyMinutes}, ${endsAt ? endsAt.toISOString() : null}::timestamptz,
               ${reason}, ${access.user.id}
        from target
        returning id, learner_id, daily_minutes, starts_at, ends_at, is_active
      ),
      audit as (
        insert into public.admin_audit_log
          (actor_user_id, action, entity_type, entity_id, details)
        select ${access.user.id}, 'learner.access_allocated', 'learner', learner_id::text,
               jsonb_build_object('daily_minutes', daily_minutes, 'reason', ${reason}, 'role', ${access.role})
        from allocation
        returning id
      )
      select allocation.* from allocation
    `;
    if (!rows.length) return json({ error: "Learner not found or learner is not active." }, 404);
    return json({ allocation: rows[0] }, 201);
  } catch (error) {
    console.error("Coki access allocation failed:", error?.message || "unknown error");
    return json({ error: "Unable to allocate learner time" }, 503);
  }
}
