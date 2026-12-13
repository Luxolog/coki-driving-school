import { requireAdmin } from "../../_lib/admin.js";
import { isSameOrigin, json, methodNotAllowed, readJson } from "../../_lib/http.js";

export async function onRequest({ request, env }) {
  if (request.method !== "GET" && request.method !== "POST") return methodNotAllowed(["GET", "POST"]);
  const access = await requireAdmin(request, env, ["owner", "admin", "support"]);
  if (!access.ok) return access.response;

  if (request.method === "GET") {
    try {
      const url = new URL(request.url);
      const status = ["pending", "confirmed", "rejected", "refunded"].includes(url.searchParams.get("status")) ? url.searchParams.get("status") : null;
      const payments = await access.sql`
        select p.id, p.learner_id, l.learner_number, l.full_name, p.amount_cents, p.currency,
          p.payment_method, p.reference, p.status, p.notes, p.paid_at, p.created_at, p.reviewed_at
        from public.payment_records p join public.learners l on l.id = p.learner_id
        where (${status}::text is null or p.status = ${status})
        order by p.created_at desc limit 100
      `;
      return json({ payments, limit: 100 });
    } catch (e) {
      console.error("Coki payment list failed:", e?.message || "unknown error");
      return json({ error: "Unable to load payment records" }, 503);
    }
  }

  if (!isSameOrigin(request)) return json({ error: "Cross-origin request blocked" }, 403);
  let body;
  try { body = await readJson(request); } catch (e) { return json({ error: e.message || "Invalid request" }, 400); }
  const learnerId = typeof body.learnerId === "string" ? body.learnerId : "";
  const amountCents = Number(body.amountCents);
  const method = body.paymentMethod;
  const reference = typeof body.reference === "string" ? body.reference.trim().slice(0, 120) : null;
  const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 500) : null;
  if (!/^[0-9a-f-]{36}$/i.test(learnerId)) return json({ error: "Select a valid learner." }, 400);
  if (!Number.isSafeInteger(amountCents) || amountCents < 100) return json({ error: "Enter a valid payment amount in cents." }, 400);
  if (!["cash", "eft", "card", "other"].includes(method)) return json({ error: "Choose a supported payment method." }, 400);
  try {
    const rows = await access.sql`
      with inserted as (
        insert into public.payment_records (learner_id, amount_cents, payment_method, reference, notes, recorded_by)
        select id, ${amountCents}, ${method}, ${reference}, ${notes}, ${access.user.id}
        from public.learners where id = ${learnerId}
        returning id, learner_id, amount_cents, currency, payment_method, reference, status, created_at
      ), audit as (
        insert into public.admin_audit_log (actor_user_id, action, entity_type, entity_id, details)
        select ${access.user.id}, 'payment.recorded', 'payment', id::text,
          jsonb_build_object('amount_cents', amount_cents, 'method', payment_method) from inserted returning id
      ) select * from inserted
    `;
    if (!rows.length) return json({ error: "Learner not found." }, 404);
    return json({ payment: rows[0] }, 201);
  } catch (e) {
    console.error("Coki payment record failed:", e?.message || "unknown error");
    return json({ error: "Unable to record payment" }, 503);
  }
}
