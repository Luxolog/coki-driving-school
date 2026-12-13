import { requireAdmin } from "../../../_lib/admin.js";
import { isSameOrigin, json, methodNotAllowed, readJson } from "../../../_lib/http.js";

export async function onRequest({ request, env, params }) {
  if (request.method !== "PATCH") return methodNotAllowed(["PATCH"]);
  if (!isSameOrigin(request)) return json({ error: "Cross-origin request blocked" }, 403);
  const access = await requireAdmin(request, env, ["owner", "admin"]);
  if (!access.ok) return access.response;

  let body;
  try { body = await readJson(request); } catch (e) {
    return json({ error: e.message || "Invalid request" }, 400);
  }
  const id = typeof params.id === "string" ? params.id : "";
  const status = body.status;
  const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 500) : "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Invalid payment identifier." }, 400);
  if (!["confirmed", "rejected"].includes(status)) return json({ error: "Choose confirmed or rejected." }, 400);
  if (status === "rejected" && notes.length < 3) {
    return json({ error: "A rejection reason is required (at least 3 characters)." }, 400);
  }

  try {
    const rows = await access.sql`
      with changed as (
        update public.payment_records p
        set status = ${status},
            reviewed_by = ${access.user.id},
            reviewed_at = now(),
            notes = case when ${notes} = '' then p.notes else ${notes} end,
            paid_at = case when ${status} = 'confirmed' then coalesce(p.paid_at, now()) else p.paid_at end
        where p.id = ${id}
          and p.status = 'pending'
          and (
            ${status} <> 'confirmed'
            or p.reference is null
            or btrim(p.reference) = ''
            or not exists (
              select 1 from public.payment_records other
              where other.id <> p.id
                and lower(btrim(other.reference)) = lower(btrim(p.reference))
                and other.status = 'confirmed'
            )
          )
        returning p.id, p.learner_id, p.amount_cents, p.currency, p.payment_method,
          p.reference, p.status, p.reviewed_at, p.paid_at
      ), audit as (
        insert into public.admin_audit_log (actor_user_id, action, entity_type, entity_id, details)
        select ${access.user.id}, 'payment.reviewed', 'payment', id::text,
          jsonb_build_object('status', status, 'reason', nullif(${notes}, ''), 'role', ${access.role})
        from changed returning id
      )
      select changed.* from changed
    `;
    if (!rows.length) {
      const exists = await access.sql`select status from public.payment_records where id = ${id} limit 1`;
      if (!exists.length) return json({ error: "Payment not found." }, 404);
      if (exists[0].status !== "pending") return json({ error: "Payment has already been reviewed." }, 409);
      return json({ error: "This payment reference has already been confirmed on another record. Investigate before approving." }, 409);
    }
    return json({ payment: rows[0] });
  } catch (e) {
    if (e?.code === "23505") return json({ error: "This payment reference already exists. Check the existing record before proceeding." }, 409);
    console.error("Coki payment review failed:", e?.message || "unknown error");
    return json({ error: "Unable to review payment" }, 503);
  }
}
