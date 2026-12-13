import { getAuthenticatedUser } from "../../_lib/auth.js";
import { getSql } from "../../_lib/db.js";
import { isSameOrigin, json, methodNotAllowed } from "../../_lib/http.js";
export async function onRequest({ request, env }) {
  if (request.method !== "POST") return methodNotAllowed(["POST"]);
  if (!isSameOrigin(request)) return json({ error: "Cross-origin request blocked" }, 403);
  const auth = await getAuthenticatedUser(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  try {
    const sql = getSql(env);
    const rows = await sql`
      with learner as (
        select id, status from public.learners where user_id = ${auth.user.id} limit 1
      ), allocation as (
        select a.learner_id, a.daily_minutes from public.learner_access_allocations a
        join learner l on l.id = a.learner_id
        where l.status = 'active' and a.is_active = true and a.starts_at <= now()
          and (a.ends_at is null or a.ends_at > now())
        order by a.created_at desc limit 1
      ), usage_row as (
        insert into public.learner_daily_usage (learner_id, usage_date, seconds_used, last_activity_at)
        select learner_id, (now() at time zone 'Africa/Johannesburg')::date, 0, now() from allocation
        on conflict (learner_id, usage_date) do update
        set seconds_used = public.learner_daily_usage.seconds_used +
          least(60, greatest(0, floor(extract(epoch from (now() - coalesce(public.learner_daily_usage.last_activity_at, now()))))::integer)),
          last_activity_at = now()
        returning learner_id, seconds_used
      )
      select l.status, a.daily_minutes, u.seconds_used from learner l
      left join allocation a on true left join usage_row u on u.learner_id = a.learner_id
    `;
    if (!rows.length) return json({ error: "Learner profile not found." }, 404);
    const r = rows[0];
    if (r.status !== "active") return json({ error: "Your learner account is not active." }, 403);
    if (!r.daily_minutes) return json({ error: "No active study-time allocation. Contact the school administrator." }, 403);
    const remaining = Math.max(0, Number(r.daily_minutes) * 60 - Number(r.seconds_used || 0));
    return json({ daily_minutes: Number(r.daily_minutes), seconds_used: Number(r.seconds_used || 0), remaining_seconds: remaining, access: remaining > 0 ? "allowed" : "limit_reached" });
  } catch (e) {
    console.error("Coki usage heartbeat failed:", e?.message || "unknown error");
    return json({ error: "Unable to verify study access" }, 503);
  }
}
