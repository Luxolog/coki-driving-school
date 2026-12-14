import { getAuthenticatedUser } from "../../_lib/auth.js";
import { getSql } from "../../_lib/db.js";
import { json, methodNotAllowed } from "../../_lib/http.js";

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  const auth = await getAuthenticatedUser(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  try {
    const sql = getSql(env);
    const rows = await sql`
      select at.id, at.status, at.started_at, at.deadline_at, at.submitted_at,
        at.score, at.total_questions, at.percentage, at.passed,
        d.code, d.title
      from public.assessment_attempts at
      join public.learners l on l.id = at.learner_id
      join public.assessment_definitions d on d.id = at.assessment_id
      where l.user_id = ${auth.user.id}
      order by at.started_at desc
      limit 50
    `;
    return json({ attempts: rows });
  } catch (error) {
    console.error("Coki learner attempt history failed:", error?.message || "unknown error");
    return json({ error: "Unable to load assessment history" }, 503);
  }
}
