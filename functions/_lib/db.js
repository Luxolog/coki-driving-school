import { neon } from "@neondatabase/serverless";

export function getSql(env) {
  if (!env.DATABASE_URL) throw new Error("Database is not configured");
  return neon(env.DATABASE_URL);
}
