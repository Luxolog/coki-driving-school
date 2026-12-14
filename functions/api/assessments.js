import { getAuthenticatedUser } from "../_lib/auth.js";
import { getSql } from "../_lib/db.js";
import { json, methodNotAllowed } from "../_lib/http.js";

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  const auth = await getAuthenticatedUser(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  try {
    const sql = getSql(env);
    const rows = await sql`
      select d.code, d.title, d.description, d.question_count, d.duration_seconds,
             d.pass_mark_percent,
             exists(select 1 from public.learners l where l.user_id = ${auth.user.id} and l.status = 'active') as learner_active,
             exists(
               select 1 from public.learners l
               join public.learner_access_allocations a on a.learner_id = l.id
               where l.user_id = ${auth.user.id} and l.status = 'active'
                 and a.is_active = true and a.starts_at <= now()
                 and (a.ends_at is null or a.ends_at > now())
             ) as has_time_allocation
      from public.assessment_definitions d
      where d.is_published = true
      order by d.code
    `;
    return json({ assessments: rows });
  } catch (e) {
    console.error("Coki assessment catalogue failed:", e?.message || "unknown error");
    return json({ error: "Unable to load assessments" }, 503);
  }
}
