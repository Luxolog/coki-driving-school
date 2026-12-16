# Ekhaya K53 — Technical and Integration Audit

**Audit date:** 16 December 2026  
**Status:** Read-only technical audit completed; release readiness not approved.  
**Scope:** GitHub repository and branch lineage, Neon project/branches, schema and data inventory, Neon Auth configuration, K53 question bank and learner assessment implementation, Cloudflare deployment path, and Central Platform integration boundary.  
**Change boundary:** No SQL writes, migrations, account creation, branch merges, deployment, DNS change, or production configuration changes were performed.

## 1. Executive summary

Ekhaya K53 has a substantive implementation on the GitHub branch `implementation/neon-production-foundation` and the Neon branch named `implementation`. The current implementation uses Cloudflare Pages Functions with Neon PostgreSQL and Neon Managed Auth. It should remain the selected technical direction for the specialist K53 application.

The default GitHub `main` branch and default Neon `main` branch are not equivalent to the implementation environment: the Neon default branch contains Neon Auth system tables but no K53 public application tables. The implementation Neon branch contains the K53 application schema and 132 questions. Do not merge or promote the implementation branch until branch drift, migration lineage, security hardening, first-owner setup and end-to-end acceptance are resolved.

A separate GitHub branch named `cloudflare-pilot-foundation` is a legacy D1 pilot scaffold. It is not the current Neon implementation and must not be merged into or substituted for the Neon architecture.

## 2. Repository and branch reconciliation

Repository: `Luxolog/coki-driving-school`.

| GitHub branch | Observed head | Audit finding |
|---|---|---|
| `main` | `8b196e739eec19b755d32712c9b3a8733f274670` | Default branch; older static/content baseline |
| `implementation/neon-production-foundation` | `bde4afc47aa452a1cd8c185c34d3f159caae82d0` | Current Neon-backed application implementation |
| `cloudflare-pilot-foundation` | `4afd8e948246ca4681c1d068954c3ead1ceb210d` | Separate D1 pilot scaffold; not canonical |
| `feature/new-k53-test-question-bank` | `a3777dba017d6be76affbb407d17db7094100aca` | Separate question-bank branch; reconcile before cherry-picking |
| `coki-timed-platform` | `67172a57d32315edd7e55330e98a0662816c3b23` | Separate timed-platform branch; do not assume it is current |

The implementation branch compares with `main` as **208 commits ahead and 1 behind**. Draft PR #7 is open, unmerged and currently reported as not mergeable. The branch is not a safe fast-forward release target until the one-commit divergence and full diff are reviewed.

The `cloudflare-pilot-foundation` branch compares with `main` as **8 commits ahead and 268 behind**. Its files describe a Cloudflare D1 schema and a Worker that exposes only a health endpoint. The README explicitly describes it as a non-production scaffold with no production authentication or learner/admin APIs. It is not the current Neon-backed application.

**Decision:** continue the K53 reconciliation against `implementation/neon-production-foundation` and its Neon `implementation` branch. Do not merge branches or copy D1 schema into the Neon product.

## 3. Neon environment inventory

Neon project: `coki-driving-school`  
Project ID: `twilight-smoke-54931391`  
Region: `aws-eu-central-1`  
PostgreSQL: 17  
Database: `coki_driving_school`

| Neon branch | Branch ID | Observed state |
|---|---|---|
| `main` (default) | `br-broad-firefly-bh4b5iah` | Neon Auth tables only; no public K53 application tables |
| `implementation` | `br-delicate-grass-bhut0rrp` | K53 application schema and question bank present |

### Default/main branch

The default branch contains the Neon Auth schema, but no public application tables for learners, assessments, attempts, answers, payments or school access. Its Neon Auth user table has zero rows. It is not currently a ready K53 application environment.

### Implementation branch

The implementation branch contains 11 public tables and 9 Neon Auth tables. The read-only row-count snapshot was:

| Table | Rows |
|---|---:|
| `assessment_definitions` | 3 |
| `assessment_questions` | 132 |
| `school_access_settings` | 1 |
| `admin_audit_log` | 0 |
| `admin_members` | 0 |
| `assessment_answers` | 0 |
| `assessment_attempts` | 0 |
| `learner_access_allocations` | 0 |
| `learner_daily_usage` | 0 |
| `learners` | 0 |
| `payment_records` | 0 |
| `neon_auth.user` | 0 |

The 132 question records and three assessment definitions are existing K53 content and must be preserved. There are currently no registered learners, Auth users, administrators, attempts, saved answers, access allocations or payment records in this implementation database snapshot.

## 4. Question bank and learner assessment experience

The database contains three unpublished assessment definitions:

| Assessment | Questions | Duration | Pass mark | Published |
|---|---:|---:|---:|---|
| Demo | 4 | 60 minutes | 90% | No |
| Test 1 | 64 | 60 minutes | 90% | No |
| Test 2 | 64 | 60 minutes | 90% | No |

Question categories:
- Road rules: 58.
- Road signs: 58.
- Vehicle controls: 16.

There are **61 distinct diagram/image references** in the database. All 61 references were matched to files in the implementation repository tree. Diagram modes recorded across the 132 questions include road markings, road rules, road signs, traffic signals and vehicle controls.

### One-question-per-page source inspection

The learner portal source has a single `currentQuestion` index. Its render function builds the current question, its diagram images and its answer options, then provides Previous and Next controls. Selecting an answer calls the server answer-save endpoint. The source therefore implements the requested one-question-at-a-time progression, with the image displayed with the current question.

The current source CSS caps an individual diagram at 360px wide and 260px high. The requested clean image presentation still needs visual acceptance on actual mobile and desktop screens; source inspection alone does not prove the final visual result.

### Assessment integrity visible in the source

- The server creates timed attempts with a stored deadline.
- A learner may have only one in-progress attempt, with a database partial unique index.
- Answers are saved through an authenticated, same-origin API.
- Manual submission is rejected while unanswered questions remain and the deadline is still active.
- Timed-out attempts are finalised server-side.
- The attempt API withholds correct-option indexes while an attempt is in progress and exposes answer review only after submission/timeout.
- Learner history is used to recover an active attempt after reload.

### Functional gaps found during source/schema review

- **Explanations:** the `assessment_questions` table has no explanation/rationale column, and the learner answer-review API returns the correct option but no explanation. Explanations are not implemented in the audited schema/API.
- **Randomisation:** the assessment-start query orders questions by `source_order`, and sends the stored options in their stored order. No question or answer randomisation was found in the audited attempt-start path. Randomisation is not implemented there.
- **Multi-school tenancy:** the current public schema has no `schools` table and no school/workspace foreign key on learner, admin, assessment or access records. The current implementation is effectively a single-school Coki workspace, not yet a proven multi-school SaaS model. Do not onboard multiple independent driving schools until school tenancy, isolation and ownership mapping are designed and tested.
- **Payment automation:** payment records are manual/offline and admin-reviewed. No payment gateway automation was evidenced in the current implementation scope.

These are source/schema findings. A real browser journey against a hosted environment has not yet been completed.

## 5. Neon Auth and first-owner readiness

The implementation branch has Neon Managed Auth (Better Auth) configured with:
- Email/password authentication enabled.
- Sign-up enabled.
- Email verification required using OTP.
- Automatic sign-in after verification enabled.
- Password-reset session revocation enabled.
- Standard SMTP configured with the required Coki sender `support@ekhayatech.co.za` and display name `Coki Driving School`.
- Trusted origins currently include the GitHub Pages origin and the planned Cloudflare Pages hostname.
- Localhost is currently allowed.

The default Neon `main` branch still reports Neon's shared email sender, rather than the required Coki SMTP sender. Both branches currently allow localhost. These settings need an environment-specific release review before any production use.

The implementation database has zero Neon Auth users and zero `admin_members` records. No first owner has been registered or promoted. The existing runbook correctly requires the owner to register through the application, complete OTP verification, and then be promoted through a guarded procedure. Do not create an owner account administratively or bypass the owner's own verification.

A previous SMTP test-send request was accepted by Neon, but actual recipient inbox receipt and the delivered From header have not been independently confirmed.

## 6. Database role and security findings — release blocker

The implementation branch read-only role audit found:
- `coki_app` can log in.
- `coki_app` currently has `CREATEDB` and `CREATEROLE`.
- `coki_app` owns all 11 public application tables.
- `coki_owner` does not currently exist.
- Row-level security is disabled on all 11 public tables and no public RLS policies were found.
- No application triggers were found.
- No application-defined public SQL functions were found beyond the installed `pgcrypto` functions.
- The current runtime role has broad table privileges, including INSERT/UPDATE/DELETE on `admin_members`.

The application code performs authentication and role checks in server-side Pages Functions. However, the current database runtime identity has excessive privileges and owns the tables, so a leaked runtime connection could bypass the intended application-level admin boundary and change role membership.

Migration `database/migrations/0009_separate_runtime_and_owner_roles.sql` is present in source and is explicitly labelled reviewed preparation only. It would create a NOLOGIN owner role, transfer ownership, remove CREATEDB/CREATEROLE from `coki_app`, remove its schema CREATE privilege and make `admin_members` read-only to the runtime role. **The migration has not been applied.** It is a security-sensitive database change and remains behind the owner's explicit `APPROVE` gate. Do not execute it as part of this read-only audit.

RLS being disabled is a separate architectural decision to review: the current design depends on a trusted server-side API boundary. Before real learner data or public hosting, decide whether to add database-enforced row policies or otherwise prove the runtime credential isolation and least-privilege model. Do not blindly enable RLS without testing the service queries and policies.

## 7. Migration lineage findings

The implementation branch contains numbered migrations `0001` through `0009`, plus a second migration path containing `migrations/20261214_assessment_attempt_guards.sql`.

The database has no discoverable migration ledger table in the application schemas. As a result, the exact order and identity of applied SQL files cannot be established from a database migration-history record; it must be inferred from the resulting objects and compared against the source files.

A duplicate assessment-attempt guard exists in two source files:
- `database/migrations/0007_one_active_attempt_per_learner.sql` creates index `assessment_attempts_one_in_progress_per_learner_idx`.
- `migrations/20261214_assessment_attempt_guards.sql` creates index `assessment_attempts_one_in_progress_per_learner`.

The implementation database contains the latter index name, not the `_idx` name. Both files express the same partial uniqueness rule, but they are separate migration paths and should not both be treated as canonical. Consolidate the source lineage in a reviewed documentation/migration plan; do not drop or recreate the live index during this audit.

The assessment definition values in the implementation database match the 0008 settings migration. The role-hardening migration 0009 is not reflected in the live role state.

## 8. Cloudflare hosting and deployment status

The current Neon-backed implementation is configured for Cloudflare Pages with Pages Functions. The repository has manual deployment workflows that require the exact input `APPROVE`. Runtime configuration requires the implementation-branch Neon connection, Neon Auth issuer/JWKS URLs and a server-only South African ID HMAC secret.

The Pages project/hostname and runtime secrets are not independently verified as configured. No successful K53 Pages deployment or browser-accessible preview was verified in this audit.

The existing PR #7 has an automatic Cloudflare GitHub integration comment. The bot reported a failed build and explicitly reported **Not deployed**. This audit did not start that build. Before opening or updating future PRs, review the Cloudflare Git integration so an unapproved automatic preview attempt cannot be triggered. The repository's manual deployment workflow is not a substitute for controlling that external Git integration.

## 9. CI and release evidence

At the audited implementation commit:
- Coki CI: passed.
- Ekhaya Security Scanning: passed.
- Android APK workflow: failed; this is an auxiliary workflow and not evidence that the web learner application passed or failed.
- PR #7 remains draft, open and unmerged.
- Dependency-review permission failure (HTTP 403) is recorded in the PR notes; it is an API/permission blocker, not a reported vulnerable dependency.

Automated checks do not replace real browser acceptance, inbox delivery confirmation, or a verified hosted runtime.

## 10. Ekhaya Central integration contract

K53 remains an independently operated specialist application. Its Neon database owns:
- School and learner records.
- Enrolment and K53-specific access.
- Question bank and assessment definitions.
- Assessment attempts, saved answers, scoring, results and learner progress.
- K53 administration and audit history.

Ekhaya Central may own the cross-product business/workspace identifier, product registration, approved entitlement coordination and authorised owner-level reporting. The Central control plane must not duplicate K53 learner or assessment records.

The future integration must use explicit, authenticated school-to-workspace linking, stable external IDs, auditable proof of ownership, narrowly scoped API credentials and idempotent events. Do not link by email match alone. Keep school-admin, instructor and learner roles distinct from Hub merchant roles. K53's core learning workflow must remain usable if Hub or the Central control plane is unavailable.

No Central integration endpoint or mapping has been proven end-to-end in this audit.

## 11. Next work and exit criteria

1. Reconcile the K53 implementation branch's 208-ahead/1-behind divergence and draft PR #7 before any merge decision.
2. Establish one canonical K53 migration lineage and document the existing implementation schema without altering it.
3. Review and obtain separate explicit approval for the least-privilege runtime-role migration; verify the resulting role/table grants on the implementation branch before any hosted learner data.
4. Complete first-owner registration and OTP verification through the application, then use the guarded owner bootstrap on the implementation branch only.
5. Confirm SMTP inbox delivery and password-reset callback behaviour.
6. Verify the Cloudflare Pages project, runtime variables and exact branch environment. Control the external automatic PR-preview integration before further PR activity.
7. Complete real browser acceptance for learner registration, profile approval, access allocation, one-question-at-a-time image display, answer save/retry, next/previous, reload/resume, timed submission, scoring, answer review, results and admin management.
10. Define and test the K53-to-Central school/workspace, entitlement and reporting contract without moving K53 operational data.
11. Keep all assessments unpublished until first-owner setup and full acceptance are complete.

## 12. Safety boundary

This audit was read-only. No Neon SQL writes, migrations, role changes, Auth user creation, question changes, branch merges, Cloudflare deployments, preview publications, DNS changes or production changes were performed.
