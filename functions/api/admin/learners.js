import { requireAdmin } from "../../_lib/admin.js";
import { json, methodNotAllowed } from "../../_lib/http.js";

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  const access = await requireAdmin(request, env);
  if (!access.ok) return access.response;

  try {
    const url = new URL(request.url);
    const query = (url.searchParams.get("q") || "").trim().slice(0, 80) || null;
    const status = url.searchParams.get("status");
    const validStatus = ["pending", "active", "suspended", "completed"].includes(status) ? status : null;
    const learners = await access.sql`
      select l.id, l.learner_number, l.full_name, l.phone, u.email, u."emailVerified" as email_verified, l.status,
             l.approved_at, l.created_at,
             coalesce((
               select a.daily_minutes from public.learner_access_allocations a
               where a.learner_id = l.id and a.is_active = true
                 and a.starts_at <= now() and (a.ends_at is null or a.ends_at > now())
               order by a.created_at desc limit 1
             ), 0) as daily_minutes,
             coalesce((
               select u.seconds_used from public.learner_daily_usage u
               where u.learner_id = l.id and u.usage_date = (now() at time zone 'Africa/Johannesburg')::date
             ), 0) as seconds_used
      from public.learners l
      left join neon_auth."user" u on u.id = l.user_id
      where (${query}::text is null or l.learner_number ilike '%' || ${query} || '%'
             or l.full_name ilike '%' || ${query} || '%'
             or coalesce(l.phone, '') ilike '%' || ${query} || '%'
             or coalesce(u.email, '') ilike '%' || ${query} || '%')
        and (${validStatus}::text is null or l.status = ${validStatus})
      order by l.created_at desc
      limit 100
    `;
    return json({ learners, limit: 100 });
  } catch (error) {
    console.error("Coki admin learner list failed:", error?.message || "unknown error");
    return json({ error: "Unable to load learner directory" }, 503);
  }
}
