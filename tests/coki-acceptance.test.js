import test from "node:test";
import assert from "node:assert/strict";

import { onRequest as startAttempt } from "../functions/api/attempts/start.js";
import { onRequest as saveAnswer } from "../functions/api/attempts/[id]/answer.js";
import { onRequest as submitAttempt } from "../functions/api/attempts/[id]/submit.js";
import { onRequest as getAttempt } from "../functions/api/attempts/[id].js";
import { onRequest as learnerAttempts } from "../functions/api/learner/attempts.js";
import { onRequest as heartbeat } from "../functions/api/learner/heartbeat.js";
import { onRequest as adminLearners } from "../functions/api/admin/learners.js";
import { onRequest as adminPayments } from "../functions/api/admin/payments.js";
import { onRequest as adminDashboard } from "../functions/api/admin/dashboard.js";
import { onRequest as adminAttempts } from "../functions/api/admin/attempts.js";
import { onRequest as adminAssessments } from "../functions/api/admin/assessments.js";
import { onRequest as adminAssessmentUpdate } from "../functions/api/admin/assessment/[code].js";
import { onRequest as adminReports } from "../functions/api/admin/reports.js";
import { onRequest as adminAudit } from "../functions/api/admin/audit.js";
import { onRequest as adminLearnerDetail } from "../functions/api/admin/learner-detail/[id].js";
import { onRequest as adminLearnerNotes } from "../functions/api/admin/learner-notes/[id].js";
import { onRequest as adminPaymentReview } from "../functions/api/admin/payment/[id].js";
import { onRequest as extendAttempt } from "../functions/api/admin/attempt/[id]/extend.js";
import { onRequest as allocateAccess } from "../functions/api/admin/access.js";
import { onRequest as revokeAccess } from "../functions/api/admin/access-revoke/[id].js";
import { isSameOrigin, json, methodNotAllowed, readJson } from "../functions/_lib/http.js";
import { validSouthAfricanId } from "../functions/_lib/identity.js";
import { requestPasswordReset, completePasswordReset } from "../auth-recovery.js";

const env = {};
const uuid = "11111111-1111-4111-8111-111111111111";
const request = (path, method = "GET", options = {}) => new Request(`https://coki.test${path}`, {
  method,
  headers: options.headers || {},
  body: options.body
});
const payload = async response => ({ status: response.status, body: await response.json() });

test("HTTP helpers enforce JSON, same-origin and method response contracts", async () => {
  const same = request("/api");
  assert.equal(isSameOrigin(same), true);
  assert.equal(isSameOrigin(new Request("https://coki.test/api", { headers: { Origin: "https://attacker.test" } })), false);
  const wrongType = request("/api", "POST", { body: "{}" });
  await assert.rejects(() => readJson(wrongType), /Content-Type must be application\/json/);
  const response = methodNotAllowed(["POST"]);
  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "POST");
  assert.equal((await payload(json({ ok: true }))).body.ok, true);
});

test("learner endpoints reject cross-origin writes before touching authentication", async () => {
  const cases = [
    [startAttempt, "/api/attempts/start", "POST", {}],
    [heartbeat, "/api/learner/heartbeat", "POST", {}],
    [saveAnswer, `/api/attempts/${uuid}/answer`, "PUT", { id: uuid }],
    [submitAttempt, `/api/attempts/${uuid}/submit`, "POST", { id: uuid }]
  ];
  for (const [handler, path, method, params] of cases) {
    const res = await handler({
      request: request(path, method, { headers: { Origin: "https://attacker.test", "Content-Type": "application/json" }, body: "{}" }),
      env,
      params
    });
    assert.equal(res.status, 403, path);
    assert.match((await res.json()).error, /Cross-origin/);
  }
});

test("learner endpoints require a verified bearer session before database access", async () => {
  const cases = [
    [startAttempt, request("/api/attempts/start", "POST", { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: "demo" }) }), {}],
    [heartbeat, request("/api/learner/heartbeat", "POST"), {}],
    [learnerAttempts, request("/api/learner/attempts"), {}],
    [getAttempt, request(`/api/attempts/${uuid}`), { id: uuid }],
    [saveAnswer, request(`/api/attempts/${uuid}/answer`, "PUT", { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ questionNumber: 1, selectedOption: 0 }) }), { id: uuid }],
    [submitAttempt, request(`/api/attempts/${uuid}/submit`, "POST"), { id: uuid }]
  ];
  for (const [handler, req, params] of cases) {
    const res = await handler({ request: req, env, params });
    assert.equal(res.status, 401, req.url);
    assert.match((await res.json()).error, /Sign in required/);
  }
});

test("admin endpoints reject unauthenticated requests without database access", async () => {
  const cases = [
    [adminLearners, request("/api/admin/learners"), {}],
    [adminPayments, request("/api/admin/payments"), {}],
    [adminPayments, request("/api/admin/payments", "POST", { headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) }), {}],
    [allocateAccess, request("/api/admin/access", "POST", { headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) }), {}],
    [revokeAccess, request(`/api/admin/access-revoke/${uuid}`, "PATCH", { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason: "Test revocation" }) }), { id: uuid }]
  ];
  for (const [handler, req, params] of cases) {
    const res = await handler({ request: req, env, params });
    assert.equal(res.status, 401, req.url);
    assert.match((await res.json()).error, /Sign in required/);
  }
});

test("attempt endpoints reject invalid identifiers and unsupported methods before database access", async () => {
  const invalidUnauthenticated = await getAttempt({ request: request("/api/attempts/not-a-uuid"), env, params: { id: "not-a-uuid" } });
  assert.equal(invalidUnauthenticated.status, 401, "authentication is required before attempt lookup");
  const wrongMethod = await startAttempt({ request: request("/api/attempts/start", "GET"), env });
  assert.equal(wrongMethod.status, 405);
  const answerWrongMethod = await saveAnswer({ request: request(`/api/attempts/${uuid}/answer`, "POST"), env, params: { id: uuid } });
  assert.equal(answerWrongMethod.status, 405);
});

test("South African ID checksum validation accepts valid IDs and rejects invalid or malformed values", () => {
  assert.equal(validSouthAfricanId("8001015009087"), true);
  assert.equal(validSouthAfricanId("8001015009088"), false);
  assert.equal(validSouthAfricanId("800101500908"), false);
  assert.equal(validSouthAfricanId("80010150090A7"), false);
  assert.equal(validSouthAfricanId(""), false);
});

test("all remaining admin workspaces and write actions require an authenticated administrator", async () => {
  const cases = [
    [adminDashboard, request("/api/admin/dashboard"), {}],
    [adminAttempts, request("/api/admin/attempts"), {}],
    [adminAssessments, request("/api/admin/assessments"), {}],
    [adminReports, request("/api/admin/reports?type=summary"), {}],
    [adminAudit, request("/api/admin/audit"), {}],
    [adminLearnerDetail, request(`/api/admin/learner-detail/${uuid}`), { id: uuid }],
    [adminLearnerNotes, request(`/api/admin/learner-notes/${uuid}`, "PATCH", { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ notes: "Test note" }) }), { id: uuid }],
    [adminPaymentReview, request(`/api/admin/payment/${uuid}`, "PATCH", { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "confirmed" }) }), { id: uuid }],
    [adminAssessmentUpdate, request("/api/admin/assessment/demo", "PATCH", { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ durationSeconds: 3600, passMarkPercent: 80, isPublished: false }) }), { code: "demo" }],
    [extendAttempt, request(`/api/admin/attempt/${uuid}/extend`, "POST", { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ minutes: 5, reason: "Testing" }) }), { id: uuid }]
  ];
  for (const [handler, req, params] of cases) {
    const res = await handler({ request: req, env, params });
    assert.equal(res.status, 401, req.url);
    assert.match((await res.json()).error, /Sign in required/);
  }
});


import { readFile } from "node:fs/promises";

test("active assessment recovery and concurrency guards remain in place", async () => {
  const start = await readFile(new URL("../functions/api/attempts/start.js", import.meta.url), "utf8");
  const history = await readFile(new URL("../functions/api/learner/attempts.js", import.meta.url), "utf8");
  const portal = await readFile(new URL("../learner-portal.js", import.meta.url), "utf8");
  const migration = await readFile(new URL("../migrations/20261214_assessment_attempt_guards.sql", import.meta.url), "utf8");
  assert.match(start, /deadline_at <= now\(\)/);
  assert.match(start, /not exists \(/);
  assert.match(start, /already have an assessment in progress/);
  assert.match(history, /at\.deadline_at/);
  assert.match(portal, /attempts\.find\(a=>a\.status==="in_progress"\)/);
  assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS assessment_attempts_one_in_progress_per_learner/);
});

test("manual submission rejects unanswered questions while timed-out submissions remain eligible", async () => {
  const submit = await readFile(new URL("../functions/api/attempts/[id]/submit.js", import.meta.url), "utf8");
  assert.match(submit, /s\.deadline_at <= now\(\) or s\.answered_questions = s\.total_questions/);
  assert.match(submit, /unansweredQuestions/);
  assert.match(submit, /}, 422\)/);
});

test("daily study-time limits remain server-enforced across heartbeats and assessment deadlines", async () => {
  const heartbeat = await readFile(new URL("../functions/api/learner/heartbeat.js", import.meta.url), "utf8");
  const start = await readFile(new URL("../functions/api/attempts/start.js", import.meta.url), "utf8");
  const answer = await readFile(new URL("../functions/api/attempts/[id]/answer.js", import.meta.url), "utf8");
  assert.match(heartbeat, /seconds_used = public\.learner_daily_usage\.seconds_used \+/);
  assert.match(heartbeat, /least\(60,/);
  assert.match(start, /least\(duration_seconds, remaining_seconds\)/);
  assert.match(answer, /at\.deadline_at > now\(\)/);
});

test("assessment review hides answer keys until completion and admin authorization is role-based", async () => {
  const attempt = await readFile(new URL("../functions/api/attempts/[id].js", import.meta.url), "utf8");
  const admin = await readFile(new URL("../functions/_lib/admin.js", import.meta.url), "utf8");
  assert.match(attempt, /case when at\.status in \('submitted','timed_out'\) then q\.correct_option_index else null end/);
  assert.match(attempt, /case when at\.status in \('submitted','timed_out'\) then aa\.is_correct else null end/);
  assert.match(admin, /from public\.admin_members/);
  assert.match(admin, /allowedRoles\.includes\(role\)/);
});

test("first-owner bootstrap requires verified email and serializes promotion", async () => {
  const runbook = await readFile(new URL("../docs/FIRST_OWNER_SETUP.md", import.meta.url), "utf8");
  assert.match(runbook, /emailVerified = true/);
  assert.match(runbook, /pg_advisory_xact_lock/);
  assert.match(runbook, /An owner already exists/);
  assert.match(runbook, /has not yet been registered or promoted/);
  assert.match(runbook, /Do not create an Auth user through an administrative API/);
});

test("password reset requests use the configured Coki reset page and do not expose account existence", async () => {
  let received;
  const auth = { requestPasswordReset: async args => { received = args; return { data: { status: true } }; } };
  await requestPasswordReset(auth, "learner@example.com", "https://coki.test/reset-password.html");
  assert.deepEqual(received, {
    email: "learner@example.com",
    redirectTo: "https://coki.test/reset-password.html"
  });
});

test("password reset rejects weak passwords and missing tokens before calling Neon Auth", async () => {
  let called = false;
  const auth = { resetPassword: async () => { called = true; return { data: { status: true } }; } };
  await assert.rejects(() => completePasswordReset(auth, "short", "valid-reset-token-123456"), /between 8 and 128/);
  await assert.rejects(() => completePasswordReset(auth, "a-secure-password", null), /invalid or has expired/);
  assert.equal(called, false);
});

test("password reset forwards a valid single-use token and new password to Neon Auth", async () => {
  let received;
  const auth = { resetPassword: async args => { received = args; return { data: { status: true } }; } };
  await completePasswordReset(auth, "a-secure-password", "valid-reset-token-123456");
  assert.deepEqual(received, { newPassword: "a-secure-password", token: "valid-reset-token-123456" });
});

test("password recovery database migration separates the runtime role from ownership", async () => {
  const migration = await readFile(new URL("../database/migrations/0009_separate_runtime_and_owner_roles.sql", import.meta.url), "utf8");
  assert.match(migration, /CREATE ROLE coki_owner NOLOGIN/);
  assert.match(migration, /REASSIGN OWNED BY coki_app TO coki_owner/);
  assert.match(migration, /ALTER ROLE coki_app NOCREATEDB NOCREATEROLE/);
  assert.match(migration, /REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public\.admin_members FROM coki_app/);
  assert.match(migration, /ALTER DEFAULT PRIVILEGES FOR ROLE coki_owner/);
});
