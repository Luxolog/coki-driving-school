import { getSql } from "../_lib/db.js";
import { getAuthenticatedUser } from "../_lib/auth.js";
import { json, methodNotAllowed } from "../_lib/http.js";

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  const auth = await getAuthenticatedUser(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);

  try {
    const sql = getSql(env);
    const rows = await sql`
      select l.id, l.learner_number, l.full_name, l.phone, l.status, l.approved_at,
             l.created_at,
             coalesce((
               select a.daily_minutes
               from public.learner_access_allocations a
               where a.learner_id = l.id
                 and a.is_active = true
                 and a.starts_at <= now()
                 and (a.ends_at is null or a.ends_at > now())
               order by a.created_at desc
               limit 1
             ), 0) as daily_minutes,
             coalesce((
               select u.seconds_used
               from public.learner_daily_usage u
               where u.learner_id = l.id
                 and u.usage_date = (now() at time zone 'Africa/Johannesburg')::date
             ), 0) as seconds_used
      from public.learners l
      where l.user_id = ${auth.user.id}
      limit 1
    `;
    return json({
      user: { id: auth.user.id, name: auth.user.name ?? null, email: auth.user.email ?? null },
      learner: rows[0] ? { ...rows[0], remaining_seconds: Math.max(0, Number(rows[0].daily_minutes) * 60 - Number(rows[0].seconds_used)) } : null
    });
  } catch (error) {
    console.error("Coki learner lookup failed:", error?.message || "unknown error");
    return json({ error: "Unable to load learner profile" }, 503);
  }
}
