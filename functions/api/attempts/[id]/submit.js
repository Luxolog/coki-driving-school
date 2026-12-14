import { getAuthenticatedUser } from "../../../_lib/auth.js";
import { getSql } from "../../../_lib/db.js";
import { isSameOrigin, json, methodNotAllowed } from "../../../_lib/http.js";

export async function onRequest({ request, env, params }) {
  if (request.method !== "POST") return methodNotAllowed(["POST"]);
  if (!isSameOrigin(request)) return json({ error: "Cross-origin request blocked" }, 403);
  const auth = await getAuthenticatedUser(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const attemptId = typeof params.id === "string" ? params.id : "";
  if (!/^[0-9a-f-]{36}$/i.test(attemptId)) return json({ error: "Invalid attempt." }, 400);
  try {
    const sql = getSql(env);
    const rows = await sql`
      with target as (
        select at.id, at.deadline_at, at.status, d.pass_mark_percent, at.total_questions
        from public.assessment_attempts at
        join public.learners l on l.id = at.learner_id
        join public.assessment_definitions d on d.id = at.assessment_id
        where at.id = ${attemptId} and l.user_id = ${auth.user.id}
        for update
      ), scored as (
        select t.id, t.deadline_at, t.status, t.pass_mark_percent, t.total_questions,
          count(aa.id) filter (where aa.answered_at is not null)::integer as answered_questions,
          count(aa.id) filter (where aa.is_correct = true)::integer as score
        from target t left join public.assessment_answers aa on aa.attempt_id = t.id
        group by t.id, t.deadline_at, t.status, t.pass_mark_percent, t.total_questions
      ), updated as (
        update public.assessment_attempts at
        set status = case when s.deadline_at <= now() then 'timed_out' else 'submitted' end,
            submitted_at = now(), score = s.score, total_questions = s.total_questions,
            percentage = case when s.total_questions > 0 then round((s.score::numeric / s.total_questions) * 100, 2) else 0 end,
            passed = case when s.total_questions > 0 then (s.score::numeric / s.total_questions) * 100 >= s.pass_mark_percent else false end
        from scored s
        where at.id = s.id and s.status = 'in_progress'
          and (s.deadline_at <= now() or s.answered_questions = s.total_questions)
        returning at.id, at.status, at.started_at, at.deadline_at, at.submitted_at,
          at.score, at.total_questions, at.percentage, at.passed
      )
      select * from updated
    `;
    if (!rows.length) {
      const incomplete = await sql`
        select at.id,
          greatest(0, at.total_questions - count(aa.id) filter (where aa.answered_at is not null))::integer as unanswered_questions,
          at.deadline_at
        from public.assessment_attempts at
        join public.learners l on l.id = at.learner_id
        left join public.assessment_answers aa on aa.attempt_id = at.id
        where at.id = ${attemptId} and l.user_id = ${auth.user.id}
          and at.status = 'in_progress' and at.deadline_at > now()
        group by at.id
      `;
      if (incomplete.length) {
        return json({
          error: "Answer every question before submitting. Unanswered questions remain.",
          unansweredQuestions: Number(incomplete[0].unanswered_questions)
        }, 422);
      }
      return json({ error: "Attempt not found or already submitted." }, 409);
    }
    return json({ result: rows[0] });
  } catch (e) {
    console.error("Coki attempt submission failed:", e?.message || "unknown error");
    return json({ error: "Unable to submit assessment" }, 503);
  }
}
