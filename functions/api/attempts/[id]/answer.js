import { getAuthenticatedUser } from "../../../_lib/auth.js";
import { getSql } from "../../../_lib/db.js";
import { isSameOrigin, json, methodNotAllowed, readJson } from "../../../_lib/http.js";

export async function onRequest({ request, env, params }) {
  if (request.method !== "PUT") return methodNotAllowed(["PUT"]);
  if (!isSameOrigin(request)) return json({ error: "Cross-origin request blocked" }, 403);
  const auth = await getAuthenticatedUser(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const attemptId = typeof params.id === "string" ? params.id : "";
  if (!/^[0-9a-f-]{36}$/i.test(attemptId)) return json({ error: "Invalid attempt." }, 400);
  let body;
  try { body = await readJson(request); } catch (e) { return json({ error: e.message || "Invalid request" }, 400); }
  const questionNumber = Number(body.questionNumber);
  const selectedOption = Number(body.selectedOption);
  if (!Number.isInteger(questionNumber) || questionNumber < 1 || !Number.isInteger(selectedOption) || selectedOption < 0 || selectedOption > 9) {
    return json({ error: "Invalid answer selection." }, 400);
  }
  try {
    const sql = getSql(env);
    const rows = await sql`
      update public.assessment_answers aa
      set selected_option = ${String(selectedOption)}, answered_at = now(),
          is_correct = (q.correct_option_index = ${selectedOption})
      from public.assessment_attempts at, public.learners l, public.assessment_questions q
      where aa.attempt_id = at.id and q.id = aa.question_id
        and l.id = at.learner_id and aa.question_number = ${questionNumber}
        and at.id = ${attemptId} and l.user_id = ${auth.user.id}
        and at.status = 'in_progress' and at.deadline_at > now()
        and l.status = 'active'
        and exists (
          select 1 from public.learner_access_allocations la
          where la.learner_id = l.id and la.is_active = true
            and la.starts_at <= now() and (la.ends_at is null or la.ends_at > now())
        )
        and ${selectedOption} < jsonb_array_length(q.options)
      returning aa.question_number, aa.answered_at
    `;
    if (!rows.length) return json({ error: "Answer not saved. The attempt may have expired or the question/option is invalid." }, 409);
    return json({ saved: true, questionNumber: rows[0].question_number, savedAt: rows[0].answered_at });
  } catch (e) {
    console.error("Coki answer save failed:", e?.message || "unknown error");
    return json({ error: "Unable to save answer" }, 503);
  }
}
