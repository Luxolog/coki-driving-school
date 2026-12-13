import { requireAdmin } from "../../_lib/admin.js";
import { json, methodNotAllowed } from "../../_lib/http.js";

function csvCell(value) {
  let text = String(value ?? "");
  // Neutralise spreadsheet formulas in exported user-controlled fields.
  if (/^[\\s]*[=+\\-@]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  const access = await requireAdmin(request, env, ["owner", "admin"]);
  if (!access.ok) return access.response;

  const url = new URL(request.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const validDate = value => !value || /^\d{4}-\d{2}-\d{2}$/.test(value);
  if (!validDate(from) || !validDate(to) || (from && to && from > to)) {
    return json({ error: "Use valid date filters in YYYY-MM-DD format." }, 400);
  }
  const start = from ? new Date(from + "T00:00:00+02:00").toISOString() : null;
  const end = to ? new Date(new Date(to + "T00:00:00+02:00").getTime() + 86400000).toISOString() : null;
  const type = url.searchParams.get("type") || "summary";

  try {
    if (type === "payments") {
      const rows = await access.sql`
        select p.id, l.learner_number, l.full_name, p.amount_cents, p.currency,
          p.payment_method, p.reference, p.status, p.paid_at, p.created_at, p.reviewed_at
        from public.payment_records p join public.learners l on l.id = p.learner_id
        where (${start}::timestamptz is null or p.created_at >= ${start}::timestamptz)
          and (${end}::timestamptz is null or p.created_at < ${end}::timestamptz)
        order by p.created_at desc limit 5000
      `;
      if (url.searchParams.get("format") === "csv") {
        const columns = ["id","learner_number","full_name","amount_cents","currency","payment_method","reference","status","paid_at","created_at","reviewed_at"];
        const body = [columns.join(","), ...rows.map(row => columns.map(key => csvCell(row[key])).join(","))].join("\r\n");
        return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="coki-payments-report.csv"', "Cache-Control": "no-store" } });
      }
      return json({ report: "payments", rows, count: rows.length });
    }

    if (type === "registrations") {
      const rows = await access.sql`
        select l.learner_number, l.full_name, u.email, u."emailVerified" as email_verified,
          l.status, l.created_at, l.approved_at
        from public.learners l left join neon_auth."user" u on u.id = l.user_id
        where (${start}::timestamptz is null or l.created_at >= ${start}::timestamptz)
          and (${end}::timestamptz is null or l.created_at < ${end}::timestamptz)
        order by l.created_at desc limit 5000
      `;
      if (url.searchParams.get("format") === "csv") {
        const columns = ["learner_number","full_name","email","email_verified","status","created_at","approved_at"];
        const body = [columns.join(","), ...rows.map(row => columns.map(key => csvCell(row[key])).join(","))].join("\r\n");
        return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="coki-registrations-report.csv"', "Cache-Control": "no-store" } });
      }
      return json({ report: "registrations", rows, count: rows.length });
    }

    if (type === "assessments") {
      const rows = await access.sql`
        select l.learner_number, l.full_name, d.code as assessment_code, d.title,
          a.status, a.score, a.total_questions, a.percentage, a.passed, a.started_at, a.submitted_at
        from public.assessment_attempts a
        join public.learners l on l.id = a.learner_id
        join public.assessment_definitions d on d.id = a.assessment_id
        where (${start}::timestamptz is null or a.started_at >= ${start}::timestamptz)
          and (${end}::timestamptz is null or a.started_at < ${end}::timestamptz)
        order by a.started_at desc limit 5000
      `;
      if (url.searchParams.get("format") === "csv") {
        const columns = ["learner_number","full_name","assessment_code","title","status","score","total_questions","percentage","passed","started_at","submitted_at"];
        const body = [columns.join(","), ...rows.map(row => columns.map(key => csvCell(row[key])).join(","))].join("\r\n");
        return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="coki-assessments-report.csv"', "Cache-Control": "no-store" } });
      }
      return json({ report: "assessments", rows, count: rows.length });
    }

    const summary = await access.sql`
      select
        count(*) filter (where status = 'confirmed')::integer as confirmed_payments,
        count(*) filter (where status = 'pending')::integer as pending_payments,
        count(*) filter (where status = 'rejected')::integer as rejected_payments,
        coalesce(sum(amount_cents) filter (where status = 'confirmed'), 0)::bigint as confirmed_revenue_cents,
        coalesce(sum(amount_cents) filter (where status = 'pending'), 0)::bigint as pending_amount_cents
      from public.payment_records
      where (${start}::timestamptz is null or created_at >= ${start}::timestamptz)
        and (${end}::timestamptz is null or created_at < ${end}::timestamptz)
    `;
    const byMethod = await access.sql`
      select payment_method, count(*)::integer as payment_count,
        coalesce(sum(amount_cents),0)::bigint as confirmed_amount_cents
      from public.payment_records
      where status = 'confirmed'
        and (${start}::timestamptz is null or paid_at >= ${start}::timestamptz)
        and (${end}::timestamptz is null or paid_at < ${end}::timestamptz)
      group by payment_method order by payment_method
    `;
    const daily = await access.sql`
      select (paid_at at time zone 'Africa/Johannesburg')::date as collection_date,
        count(*)::integer as payment_count, sum(amount_cents)::bigint as amount_cents
      from public.payment_records
      where status = 'confirmed'
        and (${start}::timestamptz is null or paid_at >= ${start}::timestamptz)
        and (${end}::timestamptz is null or paid_at < ${end}::timestamptz)
      group by collection_date order by collection_date
    `;
    if (url.searchParams.get("format") === "csv") {
      const lines = [["collection_type","label","payment_count","amount_cents"]];
      const s = summary[0] || {};
      lines.push(["summary","confirmed",s.confirmed_payments,s.confirmed_revenue_cents]);
      lines.push(["summary","pending",s.pending_payments,s.pending_amount_cents]);
      lines.push(["summary","rejected",s.rejected_payments,0]);
      for (const row of byMethod) lines.push(["payment_method",row.payment_method,row.payment_count,row.confirmed_amount_cents]);
      for (const row of daily) lines.push(["daily",row.collection_date,row.payment_count,row.amount_cents]);
      const body = lines.map(row => row.map(csvCell).join(",")).join("\\r\\n");
      return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="coki-financial-summary.csv"', "Cache-Control": "no-store" } });
    }
    return json({ report: "summary", summary: summary[0] || {}, by_method: byMethod, daily_collections: daily, filters: { from, to } });
  } catch (error) {
    console.error("Coki admin reports failed:", error?.message || "unknown error");
    return json({ error: "Unable to generate requested report" }, 503);
  }
}
