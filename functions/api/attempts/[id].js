import { getAuthenticatedUser } from "../../_lib/auth.js";
import { getSql } from "../../_lib/db.js";
import { json, methodNotAllowed } from "../../_lib/http.js";

export async function onRequest({ request, env, params }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  const auth = await getAuthenticatedUser(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const id = typeof params.id === "string" ? params.id : "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Invalid attempt." }, 400);
  try {
    const sql = getSql(env);
    await sql`
      update public.assessment_attempts at
      set status = 'timed_out', submitted_at = now(),
        score = scored.score, total_questions = scored.total_questions,
        percentage = case when scored.total_questions > 0 then round((scored.score::numeric / scored.total_questions) * 100, 2) else 0 end,
        passed = case when scored.total_questions > 0 then (scored.score::numeric / scored.total_questions) * 100 >= scored.pass_mark_percent else false end
      from (
        select target.id, d.pass_mark_percent,
          count(aa.id)::integer as total_questions,
          count(aa.id) filter (where aa.is_correct = true)::integer as score
        from public.assessment_attempts target
        join public.learners l on l.id = target.learner_id
        join public.assessment_definitions d on d.id = target.assessment_id
        left join public.assessment_answers aa on aa.attempt_id = target.id
        where target.id = ${id} and l.user_id = ${auth.user.id}
          and target.status = 'in_progress' and target.deadline_at <= now()
        group by target.id, d.pass_mark_percent
      ) scored
      where at.id = scored.id
    `;
    const rows = await sql`
      select at.id, at.status, at.started_at, at.deadline_at, at.submitted_at,
        at.score, at.total_questions, at.percentage, at.passed,
        d.code, d.title,
        coalesce(jsonb_agg(jsonb_build_object(
          'number', aa.question_number, 'selectedOption', aa.selected_option,
          'answeredAt', aa.answered_at, 'question', q.prompt, 'options', q.options,
          'diagramImages', q.diagram_images, 'diagramMode', q.diagram_mode,
          'correctOptionIndex', case when at.status in ('submitted','timed_out') then q.correct_option_index else null end,
          'isCorrect', case when at.status in ('submitted','timed_out') then aa.is_correct else null end
        ) order by aa.question_number) filter (where aa.id is not null), '[]'::jsonb) as answers
      from public.assessment_attempts at
      join public.learners l on l.id = at.learner_id
      join public.assessment_definitions d on d.id = at.assessment_id
      left join public.assessment_answers aa on aa.attempt_id = at.id
      left join public.assessment_questions q on q.id = aa.question_id
      where at.id = ${id} and l.user_id = ${auth.user.id}
      group by at.id, d.code, d.title
    `;
    if (!rows.length) return json({ error: "Attempt not found." }, 404);
    return json({ attempt: rows[0] });
  } catch (e) {
    console.error("Coki attempt status failed:", e?.message || "unknown error");
    return json({ error: "Unable to load attempt" }, 503);
  }
}
