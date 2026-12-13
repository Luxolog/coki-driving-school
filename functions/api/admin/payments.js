import { requireAdmin } from "../../_lib/admin.js";
import { json, methodNotAllowed } from "../../_lib/http.js";
export async function onRequest({ request, env }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  const access = await requireAdmin(request, env, ["owner", "admin", "support"]);
  if (!access.ok) return access.response;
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
