import { getSql } from "../../_lib/db.js";
import { getAuthenticatedUser } from "../../_lib/auth.js";
import { isSameOrigin, json, methodNotAllowed, readJson } from "../../_lib/http.js";

function validSouthAfricanId(value) {
  if (!/^\d{13}$/.test(value)) return false;
  const digits = value.split("").map(Number);
  const oddSum = digits.slice(0, 12).filter((_, i) => i % 2 === 0).reduce((s, n) => s + n, 0);
  const evenDigits = digits.slice(0, 12).filter((_, i) => i % 2 === 1).join("");
  const doubled = String(Number(evenDigits) * 2);
  const evenSum = doubled.split("").reduce((s, n) => s + Number(n), 0);
  return (10 - ((oddSum + evenSum) % 10)) % 10 === digits[12];
}
async function hmacId(value, secret) {
  if (!secret) throw new Error("Identity verification is not configured");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return Array.from(new Uint8Array(sig), b => b.toString(16).padStart(2, "0")).join("");
}
export async function onRequest({ request, env }) {
  if (request.method !== "POST") return methodNotAllowed(["POST"]);
  if (!isSameOrigin(request)) return json({ error: "Cross-origin request blocked" }, 403);
  const auth = await getAuthenticatedUser(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  let body;
  try { body = await readJson(request); } catch (e) { return json({ error: e.message || "Invalid request" }, 400); }
  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const idNumber = typeof body.idNumber === "string" ? body.idNumber.replace(/\s/g, "") : "";
  if (fullName.length < 2 || fullName.length > 120) return json({ error: "Enter your full name (2–120 characters)." }, 400);
  if (phone.length > 30) return json({ error: "Phone number is too long." }, 400);
  if (idNumber && !validSouthAfricanId(idNumber)) return json({ error: "Enter a valid 13-digit South African ID number." }, 400);
  try {
    const sql = getSql(env);
    const digest = idNumber ? await hmacId(idNumber, env.SA_ID_HMAC_SECRET) : null;
    const learnerNumber = `COKI-${crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
    const rows = await sql`
      with new_learner as (
        insert into public.learners (user_id, learner_number, full_name, phone, id_number_hmac, id_number_last4)
        values (${auth.user.id}, ${learnerNumber}, ${fullName}, ${phone || null}, ${digest}, ${idNumber ? idNumber.slice(-4) : null})
        on conflict do nothing returning id, learner_number, full_name, phone, status, created_at
      ), audit_event as (
        insert into public.admin_audit_log (actor_user_id, action, entity_type, entity_id, details)
        select ${auth.user.id}, 'learner.profile_created', 'learner', id, jsonb_build_object('source', 'self_service')
        from new_learner returning id
      ) select * from new_learner
    `;
    if (!rows.length) return json({ error: "A learner profile or ID number already exists for this account." }, 409);
    return json({ learner: rows[0] }, 201);
  } catch (e) {
    console.error("Coki profile creation failed:", e?.message || "unknown error");
    return json({ error: "Unable to create learner profile" }, 503);
  }
}
