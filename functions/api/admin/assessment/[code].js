import { requireAdmin } from "../../../_lib/admin.js";
import { isSameOrigin, json, methodNotAllowed, readJson } from "../../../_lib/http.js";
export async function onRequest({ request, env, params }) {
  if (request.method !== "PATCH") return methodNotAllowed(["PATCH"]);
  if (!isSameOrigin(request)) return json({ error: "Cross-origin request blocked" }, 403);
  const access = await requireAdmin(request, env, ["owner", "admin"]);
  if (!access.ok) return access.response;
  const code = typeof params.code === "string" ? params.code.toLowerCase() : "";
  if (!/^(demo|test1|test2)$/.test(code)) return json({ error: "Invalid assessment." }, 400);
  let body;
  try { body = await readJson(request); } catch (e) { return json({ error: e.message || "Invalid request" }, 400); }
  const durationSeconds = Number(body.durationSeconds);
  const passMark = Number(body.passMarkPercent);
  const publish = body.isPublished;
  if (!Number.isInteger(durationSeconds) || durationSeconds < 60 || durationSeconds > 86400) return json({ error: "Duration must be between 1 minute and 24 hours." }, 400);
  if (!Number.isFinite(passMark) || passMark < 0 || passMark > 100) return json({ error: "Pass mark must be between 0 and 100." }, 400);
  if (typeof publish !== "boolean") return json({ error: "Specify whether the assessment should be published." }, 400);
  try {
    const rows = await access.sql`
      with question_count as (
        select count(*)::integer as total from public.assessment_questions q
        join public.assessment_definitions d on d.id = q.assessment_id
        where d.code = ${code}
      ), changed as (
        update public.assessment_definitions d
        set duration_seconds = ${durationSeconds}, pass_mark_percent = ${passMark},
            is_published = ${publish}, updated_at = now()
        where d.code = ${code}
          and (not ${publish} or d.question_count = (select total from question_count))
        returning d.id, d.code, d.title, d.question_count, d.duration_seconds, d.pass_mark_percent, d.is_published
      ), audit as (
        insert into public.admin_audit_log (actor_user_id, action, entity_type, entity_id, details)
        select ${access.user.id}, 'assessment.configuration_changed', 'assessment', code,
          jsonb_build_object('duration_seconds', duration_seconds, 'pass_mark_percent', pass_mark_percent, 'is_published', is_published)
        from changed returning id
      ) select * from changed
    `;
    if (!rows.length) return json({ error: "Assessment not found or source question count is incomplete." }, 409);
    return json({ assessment: rows[0] });
  } catch (e) {
    console.error("Coki assessment config failed:", e?.message || "unknown error");
    return json({ error: "Unable to update assessment settings" }, 503);
  }
}
