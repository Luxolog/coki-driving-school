import { requireAdmin } from "../../_lib/admin.js";
import { isSameOrigin, json, methodNotAllowed, readJson } from "../../_lib/http.js";

export async function onRequest({ request, env }) {
  if (request.method !== "GET" && request.method !== "PATCH") return methodNotAllowed(["GET", "PATCH"]);
  const access = await requireAdmin(request, env, ["owner"]);
  if (!access.ok) return access.response;

  if (request.method === "GET") {
    try {
      const rows = await access.sql`
        select auto_allocate_on_payment, daily_minutes, duration_days, updated_at
        from public.school_access_settings where singleton = true
      `;
      return json({ settings: rows[0] || { auto_allocate_on_payment: false, daily_minutes: null, duration_days: null } });
    } catch (e) {
      console.error("Coki access settings lookup failed:", e?.message || "unknown error");
      return json({ error: "Unable to load school access settings" }, 503);
    }
  }

  if (!isSameOrigin(request)) return json({ error: "Cross-origin request blocked" }, 403);
  let body;
  try { body = await readJson(request); } catch (e) {
    return json({ error: e.message || "Invalid request" }, 400);
  }
  const enabled = body.autoAllocateOnPayment;
  const dailyMinutes = body.dailyMinutes === null || body.dailyMinutes === "" ? null : Number(body.dailyMinutes);
  const durationDays = body.durationDays === null || body.durationDays === "" ? null : Number(body.durationDays);
  if (typeof enabled !== "boolean") return json({ error: "Specify whether automatic access allocation is enabled." }, 400);
  if (enabled && (!Number.isInteger(dailyMinutes) || dailyMinutes < 1 || dailyMinutes > 1440 ||
      !Number.isInteger(durationDays) || durationDays < 1 || durationDays > 365)) {
    return json({ error: "Set daily minutes (1–1440) and access duration (1–365 days) before enabling automatic allocation." }, 400);
  }
  try {
    const rows = await access.sql`
      with changed as (
        update public.school_access_settings
        set auto_allocate_on_payment = ${enabled},
            daily_minutes = ${dailyMinutes},
            duration_days = ${durationDays},
            updated_by = ${access.user.id},
            updated_at = now()
        where singleton = true
        returning auto_allocate_on_payment, daily_minutes, duration_days, updated_at
      ), audit as (
        insert into public.admin_audit_log (actor_user_id, action, entity_type, entity_id, details)
        select ${access.user.id}, 'school.access_policy_updated', 'school', 'access',
          jsonb_build_object('auto_allocate_on_payment', auto_allocate_on_payment,
            'daily_minutes', daily_minutes, 'duration_days', duration_days)
        from changed returning id
      )
      select * from changed
    `;
    return json({ settings: rows[0] });
  } catch (e) {
    console.error("Coki access settings update failed:", e?.message || "unknown error");
    return json({ error: "Unable to save school access settings" }, 503);
  }
}
