import { getAuthenticatedUser } from "./auth.js";
import { getSql } from "./db.js";
import { json } from "./http.js";

export async function requireAdmin(request, env, allowedRoles = ["owner", "admin", "instructor", "support"]) {
  const auth = await getAuthenticatedUser(request, env);
  if (!auth.ok) return { ok: false, response: json({ error: auth.error }, auth.status) };
  const sql = getSql(env);
  const rows = await sql`
    select role
    from public.admin_members
    where user_id = ${auth.user.id}
    limit 1
  `;
  const role = rows[0]?.role;
  if (!role || !allowedRoles.includes(role)) {
    return { ok: false, response: json({ error: "Administrator access required" }, 403) };
  }
  return { ok: true, user: auth.user, role, sql };
}
