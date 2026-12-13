import { requireAdmin } from "../../../_lib/admin.js";
import { json, methodNotAllowed } from "../../../_lib/http.js";

export async function onRequest({ request, env, params }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  const access = await requireAdmin(request, env, ["owner", "admin"]);
  if (!access.ok) return access.response;
  const learnerId = typeof params.id === "string" ? params.id : "";
  if (!/^[0-9a-f-]{36}$/i.test(learnerId)) return json({ error: "Invalid learner identifier." }, 400);
  try {
    const [profile, allocations, payments, attempts] = await Promise.all([
      access.sql`select l.id, l.learner_number, l.full_name, l.phone, l.status, l.notes, l.created_at,
        l.approved_at, u.email, u."emailVerified" as email_verified
        from public.learners l left join neon_auth."user" u on u.id = l.user_id
        where l.id = ${learnerId} limit 1`,
      access.sql`select id, daily_minutes, starts_at, ends_at, is_active, reason, created_at
        from public.learner_access_allocations where learner_id = ${learnerId}
        order by created_at desc limit 30`,
      access.sql`select id, amount_cents, currency, payment_method, reference, status, paid_at, created_at, notes
        from public.payment_records where learner_id = ${learnerId}
        order by created_at desc limit 30`,
      access.sql`select at.id, at.status, at.started_at, at.submitted_at, at.score,
        at.total_questions, at.percentage, at.passed, d.title
        from public.assessment_attempts at join public.assessment_definitions d on d.id = at.assessment_id
        where at.learner_id = ${learnerId} order by at.started_at desc limit 30`
    ]);
    if (!profile.length) return json({ error: "Learner not found." }, 404);
    return json({ learner: profile[0], allocations, payments, attempts });
  } catch (error) {
    console.error("Coki learner detail lookup failed:", error?.message || "unknown error");
    return json({ error: "Unable to load learner details" }, 503);
  }
}
