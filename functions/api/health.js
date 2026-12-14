import { getSql } from "../_lib/db.js";
import { json, methodNotAllowed } from "../_lib/http.js";

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return methodNotAllowed(["GET"]);
  try {
    const sql = getSql(env);
    const rows = await sql`select current_timestamp as checked_at`;
    return json({
      status: "ok",
      service: "coki-driving-school-api",
      database: "connected",
      checkedAt: rows[0]?.checked_at ?? null
    });
  } catch (error) {
    console.error("Coki health check failed:", error?.message || "unknown error");
    return json({ status: "degraded", database: "unavailable" }, 503);
  }
}
