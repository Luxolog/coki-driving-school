import { requireAdmin } from "../../../_lib/admin.js";
import { isSameOrigin, json, methodNotAllowed, readJson } from "../../../_lib/http.js";
export async function onRequest({ request, env, params }) {
  if (request.method !== "PATCH") return methodNotAllowed(["PATCH"]);
  if (!isSameOrigin(request)) return json({ error: "Cross-origin request blocked" }, 403);
  const access = await requireAdmin(request, env, ["owner", "admin"]);
  if (!access.ok) return access.response;
  let body;
  try { body = await readJson(request); } catch (e) { return json({ error: e.message || "Invalid request" }, 400); }
  const id = typeof params.id === "string" ? params.id : "";
  const status = body.status;
  const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 500) : null;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Invalid payment identifier." }, 400);
  if (!["confirmed", "rejected", "refunded"].includes(status)) return json({ error: "Choose confirmed, rejected or refunded." }, 400);
  try {
    const rows = await access.sql`
      with changed as (
        update public.payment_records set status = ${status}, reviewed_by = ${access.user.id},
          reviewed_at = now(), notes = coalesce(${notes}, notes),
          paid_at = case when ${status} = 'confirmed' then coalesce(paid_at, now()) else paid_at end
        where id = ${id} and status = 'pending'
        returning id, learner_id, amount_cents, currency, status, reviewed_at
      ), audit as (
        insert into public.admin_audit_log (actor_user_id, action, entity_type, entity_id, details)
        select ${access.user.id}, 'payment.reviewed', 'payment', id::text,
          jsonb_build_object('status', status, 'role', ${access.role}) from changed returning id
      ) select * from changed
    `;
    if (!rows.length) return json({ error: "Pending payment not found. It may already have been reviewed." }, 404);
    return json({ payment: rows[0] });
  } catch (e) {
    console.error("Coki payment review failed:", e?.message || "unknown error");
    return json({ error: "Unable to review payment" }, 503);
  }
}
