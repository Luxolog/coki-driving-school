import { requireAdmin } from "../../_lib/admin.js";
import { json, methodNotAllowed } from "../../_lib/http.js";
export async function onRequest({ request, env }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  const access = await requireAdmin(request, env, ["owner", "admin"]);
  if (!access.ok) return access.response;
  try {
    const rows = await access.sql`
      select d.code, d.title, d.description, d.question_count, d.duration_seconds,
        d.pass_mark_percent, d.is_published,
        count(q.id)::integer as imported_question_count
      from public.assessment_definitions d
      left join public.assessment_questions q on q.assessment_id = d.id
      group by d.id order by d.code
    `;
    return json({ assessments: rows });
  } catch (e) {
    console.error("Coki admin assessment list failed:", e?.message || "unknown error");
    return json({ error: "Unable to load assessment settings" }, 503);
  }
}
