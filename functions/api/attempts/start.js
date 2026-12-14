import { getAuthenticatedUser } from "../../_lib/auth.js";
import { getSql } from "../../_lib/db.js";
import { isSameOrigin, json, methodNotAllowed, readJson } from "../../_lib/http.js";

export async function onRequest({ request, env }) {
  if (request.method !== "POST") return methodNotAllowed(["POST"]);
  if (!isSameOrigin(request)) return json({ error: "Cross-origin request blocked" }, 403);
  const auth = await getAuthenticatedUser(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  let body;
  try { body = await readJson(request); } catch (e) { return json({ error: e.message || "Invalid request" }, 400); }
  const code = typeof body.code === "string" ? body.code.trim().toLowerCase() : "";
  if (!/^(demo|test1|test2)$/.test(code)) return json({ error: "Choose a valid assessment." }, 400);
  try {
    const sql = getSql(env);
    // Close expired attempts before checking the one-active-attempt guard.
    // The partial unique index is the final concurrency-safe backstop.
    await sql`
      with expired as (
        select at.id, at.total_questions, d.pass_mark_percent
        from public.assessment_attempts at
        join public.learners l on l.id = at.learner_id
        join public.assessment_definitions d on d.id = at.assessment_id
        where l.user_id = ${auth.user.id}
          and at.status = 'in_progress'
          and at.deadline_at <= now()
        for update of at
      ), scored as (
        select e.id, e.total_questions, e.pass_mark_percent,
          count(aa.id) filter (where aa.is_correct = true)::integer as score
        from expired e
        left join public.assessment_answers aa on aa.attempt_id = e.id
        group by e.id, e.total_questions, e.pass_mark_percent
      )
      update public.assessment_attempts at
      set status = 'timed_out', submitted_at = now(),
          score = s.score, total_questions = s.total_questions,
          percentage = case when s.total_questions > 0 then round((s.score::numeric / s.total_questions) * 100, 2) else 0 end,
          passed = case when s.total_questions > 0 then (s.score::numeric / s.total_questions) * 100 >= s.pass_mark_percent else false end
      from scored s
      where at.id = s.id and at.status = 'in_progress'
    `;
    const rows = await sql`
      with eligible as (
        select l.id as learner_id, d.id as assessment_id, d.duration_seconds, d.question_count,
          greatest(0, a.daily_minutes * 60 - coalesce(u.seconds_used, 0))::integer as remaining_seconds
        from public.learners l
        join public.assessment_definitions d on d.code = ${code} and d.is_published = true
        join lateral (
          select a.daily_minutes
          from public.learner_access_allocations a
          where a.learner_id = l.id and a.is_active = true
            and a.starts_at <= now() and (a.ends_at is null or a.ends_at > now())
          order by a.created_at desc
          limit 1
        ) a on true
        left join public.learner_daily_usage u on u.learner_id = l.id
          and u.usage_date = (now() at time zone 'Africa/Johannesburg')::date
        where l.user_id = ${auth.user.id} and l.status = 'active'
          and (a.daily_minutes * 60 - coalesce(u.seconds_used, 0)) > 0
          and not exists (
            select 1 from public.assessment_attempts active_attempt
            where active_attempt.learner_id = l.id and active_attempt.status = 'in_progress'
          )
      ), created as (
        insert into public.assessment_attempts
          (learner_id, assessment_id, started_at, deadline_at, total_questions)
        select learner_id, assessment_id, now(), now() + make_interval(secs => least(duration_seconds, remaining_seconds)), question_count
        from eligible
        returning id, learner_id, assessment_id, started_at, deadline_at, total_questions
      ), answer_slots as (
        insert into public.assessment_answers (attempt_id, question_number, question_id)
        select c.id, q.question_number, q.id
        from created c join public.assessment_questions q on q.assessment_id = c.assessment_id
        returning id
      )
      select c.id, c.started_at, c.deadline_at, c.total_questions,
             d.code, d.title, d.pass_mark_percent,
             coalesce(jsonb_agg(jsonb_build_object(
               'questionId', q.id, 'number', q.question_number,
               'question', q.prompt, 'options', q.options,
               'category', q.category, 'diagramImages', q.diagram_images,
               'diagramMode', q.diagram_mode
             ) order by q.source_order) filter (where q.id is not null), '[]'::jsonb) as questions
      from created c join public.assessment_definitions d on d.id = c.assessment_id
      left join public.assessment_questions q on q.assessment_id = c.assessment_id
      group by c.id, c.started_at, c.deadline_at, c.total_questions, d.code, d.title, d.pass_mark_percent
    `;
    if (!rows.length) {
      const active = await sql`
        select at.id, at.deadline_at, d.code, d.title
        from public.assessment_attempts at
        join public.learners l on l.id = at.learner_id
        join public.assessment_definitions d on d.id = at.assessment_id
        where l.user_id = ${auth.user.id} and at.status = 'in_progress'
        order by at.started_at desc limit 1
      `;
      if (active.length) return json({ error: "You already have an assessment in progress. Resume it before starting another.", activeAttempt: active[0] }, 409);
      return json({ error: "Your account is not active, has no allocated study time, or this assessment is not available." }, 403);
    }
    return json({ attempt: rows[0] }, 201);
  } catch (e) {
    if (e?.code === "23505") return json({ error: "You already have an assessment in progress. Resume or submit that assessment before starting another." }, 409);
    console.error("Coki attempt start failed:", e?.message || "unknown error");
    return json({ error: "Unable to start assessment" }, 503);
  }
}
