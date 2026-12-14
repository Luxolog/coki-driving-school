import { requireAdmin } from "../../_lib/admin.js";
import { json, methodNotAllowed } from "../../_lib/http.js";

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  const access = await requireAdmin(request, env, ["owner", "admin"]);
  if (!access.ok) return access.response;

  try {
    const rows = await access.sql`
      with learner_stats as (
        select
          count(*)::integer as total_learners,
          count(*) filter (where l.created_at >= date_trunc('day', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg')::integer as registrations_today,
          count(*) filter (where l.created_at >= date_trunc('week', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg')::integer as registrations_week,
          count(*) filter (where l.created_at >= date_trunc('month', now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg')::integer as registrations_month,
          count(*) filter (where u."emailVerified" = true)::integer as verified_learners,
          count(*) filter (where coalesce(u."emailVerified", false) = false)::integer as unverified_learners,
          count(*) filter (where l.status = 'pending')::integer as pending_learners,
          count(*) filter (where l.status = 'active')::integer as active_learners,
          count(*) filter (where l.status = 'suspended')::integer as suspended_learners,
          count(*) filter (where l.status = 'completed')::integer as completed_learners
        from public.learners l
        left join neon_auth."user" u on u.id = l.user_id
      ), access_stats as (
        select count(distinct l.id)::integer as learners_with_allocation
        from public.learners l join public.learner_access_allocations a on a.learner_id = l.id
        where l.status = 'active' and a.is_active = true and a.starts_at <= now()
          and (a.ends_at is null or a.ends_at > now())
      ), attempt_stats as (
        select count(*)::integer as attempts_started,
          count(*) filter (where status in ('submitted','timed_out'))::integer as attempts_completed,
          count(*) filter (where passed = true)::integer as passed_attempts,
          count(*) filter (where passed = false)::integer as failed_attempts,
          round(100.0 * count(*) filter (where passed = true) /
            nullif(count(*) filter (where passed is not null), 0), 1) as pass_rate_percent
        from public.assessment_attempts
      ), payment_stats as (
        select count(*) filter (where status = 'pending')::integer as pending_payments,
          count(*) filter (where status = 'confirmed')::integer as confirmed_payments,
          count(*) filter (where status = 'rejected')::integer as rejected_payments,
          coalesce(sum(amount_cents) filter (where status = 'confirmed'), 0)::bigint as confirmed_revenue_cents
        from public.payment_records
      )
      select ls.*, greatest(ls.active_learners - ast.learners_with_allocation, 0)::integer as active_learners_without_allocation,
        ast.learners_with_allocation, ats.attempts_started, ats.attempts_completed,
        ats.passed_attempts, ats.failed_attempts, ats.pass_rate_percent,
        ps.pending_payments, ps.confirmed_payments, ps.rejected_payments, ps.confirmed_revenue_cents
      from learner_stats ls cross join access_stats ast cross join attempt_stats ats cross join payment_stats ps
    `;
    return json({ dashboard: rows[0] || {} });
  } catch (error) {
    console.error("Coki admin dashboard metrics failed:", error?.message || "unknown error");
    return json({ error: "Unable to load school dashboard metrics" }, 503);
  }
}
