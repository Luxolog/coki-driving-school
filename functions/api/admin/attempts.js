import { requireAdmin } from "../../_lib/admin.js";
import { json, methodNotAllowed } from "../../_lib/http.js";
export async function onRequest({ request, env }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  const access = await requireAdmin(request, env, ["owner", "admin", "instructor", "support"]);
  if (!access.ok) return access.response;
  try {
    const url = new URL(request.url);
    const status = ["in_progress", "submitted", "timed_out", "cancelled"].includes(url.searchParams.get("status")) ? url.searchParams.get("status") : null;
    const rows = await access.sql`
      select at.id, at.status, at.started_at, at.deadline_at, at.submitted_at,
        at.score, at.total_questions, at.percentage, at.passed,
        l.id as learner_id, l.learner_number, l.full_name, d.code as assessment_code, d.title,
        count(aa.id) filter (where aa.answered_at is not null)::integer as answered_count
      from public.assessment_attempts at
      join public.learners l on l.id = at.learner_id
      join public.assessment_definitions d on d.id = at.assessment_id
      left join public.assessment_answers aa on aa.attempt_id = at.id
      where (${status}::text is null or at.status = ${status})
      group by at.id, l.id, d.code, d.title
      order by at.started_at desc limit 100
    `;
    return json({ attempts: rows, limit: 100 });
  } catch (e) {
    console.error("Coki admin attempts failed:", e?.message || "unknown error");
    return json({ error: "Unable to load assessment activity" }, 503);
  }
}
