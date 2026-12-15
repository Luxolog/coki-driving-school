# Coki Driving School — Neon backend

## Neon project
- Project: `coki-driving-school`
- Project ID: `twilight-smoke-54931391`
- Region: `aws-eu-central-1`
- PostgreSQL: 17
- Database: `coki_driving_school`
- Application role: `coki_app`
- Default branch: `main`
- Dedicated development branch: `implementation` (`br-delicate-grass-bhut0rrp`)

Use the pooled connection string for application traffic and the restricted `coki_app` role. Keep all connection strings in encrypted hosting settings or ignored local configuration. Never commit database credentials.

## Authentication
Neon Managed Auth is provisioned on the implementation branch. Its current configuration is:
- Application name: `Coki Driving School`.
- Email/password authentication enabled; sign-up enabled.
- Email verification required using OTP.
- Automatic sign-in after successful verification enabled.
- Password reset revokes existing sessions.
- Trusted origins: `https://luxolog.github.io` and `https://coki-driving-school.pages.dev` (the latter is the planned Pages hostname; hosting project creation/deployment is not yet verified).
- Localhost allowed for development.
- Current email provider: standard SMTP using `mail.ekhayatech.co.za`, port `465`, username `support@ekhayatech.co.za`, sender `support@ekhayatech.co.za`, display name `Coki Driving School`. The password is stored in Neon Auth and is redacted from configuration read-back.

The implementation branch's Neon Auth base URL and JWKS URL are available from Neon configuration. Store these as server-side runtime variables named `NEON_AUTH_BASE_URL` and `NEON_AUTH_JWKS_URL`.

**Required sender identity:** all Coki application emails, including registration OTPs and password-reset messages, must send from `support@ekhayatech.co.za` with display name `Coki Driving School`. The standard SMTP provider has now been saved and read back successfully on the implementation branch. A test email was submitted through the saved provider to the previously supplied owner email address, and Neon returned success. The recipient inbox and displayed From header still need human confirmation. Do not place SMTP credentials in Git or public browser variables.

## Application environment variables
The current Pages Functions code requires:
- `DATABASE_URL`: pooled connection string for the implementation branch, using `coki_app`.
- `NEON_AUTH_BASE_URL`: implementation branch Neon Auth base URL.
- `NEON_AUTH_JWKS_URL`: implementation branch JWKS URL.
- `SA_ID_HMAC_SECRET`: high-entropy server-only key used for privacy-preserving South African ID handling.

The migration process may require a separate direct database connection, but it is not a Pages Functions runtime variable. The application code does not currently read `DATABASE_URL_UNPOOLED` or `NEON_AUTH_COOKIE_SECRET`; do not add unused values to the hosting environment.

Never use browser-visible variables for database credentials, HMAC secrets or server keys.

## Data protection
- South African ID numbers are checksum-validated server-side.
- The full ID number is not persisted; only a keyed HMAC and last four digits are stored.
- Privileged database access remains server-side.
- Administrative actions affecting learners, access, payments or assessments are audited.

## Assessment configuration
Demo, Test 1 and Test 2 are configured on the implementation branch for 60 minutes and a 90% pass mark, as approved. All assessments remain unpublished until first-owner setup and acceptance.

## Release constraint
The implementation branch is for development and acceptance preparation. Do not change production secrets, merge to `main`, change DNS, or deploy to preview/production without explicit owner approval.

## Milestone 2 assessment integrity update — 14 December 2026

The implementation branch database now has the additive partial unique index:

```sql
CREATE UNIQUE INDEX IF NOT EXISTS assessment_attempts_one_in_progress_per_learner
  ON public.assessment_attempts (learner_id)
  WHERE status = 'in_progress';
```

This enforces no more than one in-progress assessment per learner, including concurrent start requests. The Pages Function closes expired in-progress attempts and calculates their result before allowing a new attempt. The database was checked after the index was applied; there were no active attempts or learner records at that time.

Manual assessment submission now requires every question to have a saved answer while the server deadline remains in the future. A timed-out assessment can still be finalized with unanswered questions counted as incorrect. The learner dashboard now recovers the server's in-progress attempt from assessment history instead of relying only on browser session storage.

Validation completed on 14 December 2026:
- Coki learner/admin acceptance workflow: passed.
- Coki CI syntax validation: passed.
- Cloudflare Pages Functions bundle: passed.
- Neon index existence and definition: verified.
- PostgreSQL EXPLAIN parsing for the expiry and submission queries: passed.

These are code, build, and database-structure checks. They do not replace the real-browser learner journey or owner email-verification test. No Pages deployment, preview, DNS change, merge, or production change was made.


## Email sender requirement — 14 December 2026

The owner's instruction is that **all Coki emails must use `support@ekhayatech.co.za`** for now. This includes Neon Auth verification OTPs and password-reset emails. Keep the display name as `Coki Driving School`.

Verified implementation-branch settings:
- SMTP host: `mail.ekhayatech.co.za`
- Port: `465` (SSL/TLS)
- Username and sender: `support@ekhayatech.co.za`
- Sender display name: `Coki Driving School`
- Password: stored in Neon Auth; never expose or commit it.

A test email was submitted to the previously supplied owner email address. Neon returned `success: true`; actual inbox receipt and the visible From header still require confirmation. This is an implementation-branch configuration only; no production email settings were changed.


## Milestone 1 — runtime role hardening (prepared, not executed)

A reviewed migration is available at `database/migrations/0009_separate_runtime_and_owner_roles.sql`. It separates the database/object owner (`coki_owner`, NOLOGIN) from the Pages Functions runtime role (`coki_app`), removes database/role creation privileges from the runtime role, limits it to application data operations, and makes `admin_members` read-only to the application. Future migration objects created by `coki_owner` receive the required runtime DML grants.

**Execution gate:** this migration changes database ownership and privileges. It has not been run. Execute only on the Neon implementation branch after explicit `APPROVE` authorisation, using a Neon administrative connection. Do not run it as the Pages Functions runtime identity. After it is applied, migrations and first-owner bootstrap must use an administrative/migration identity; the runtime role must never be able to insert or update `admin_members`.

Post-migration verification must confirm:
- `coki_app` has `rolcreatedb=false` and `rolcreaterole=false`.
- `coki_app` can read `admin_members` but cannot insert, update, delete or truncate it.
- `coki_app` can perform required learner, payment, assessment and audit operations.
- The public schema and application tables are owned by `coki_owner`, not `coki_app`.
- The Cloudflare runtime connection string uses `coki_app`, never the migration owner.


## Password recovery implementation — 15 December 2026

The learner and administrator sign-in pages now include a password-recovery request flow. Both use Neon Auth's built-in `requestPasswordReset` API and direct users to the shared `reset-password.html` page, which completes the reset through Neon Auth's `resetPassword` API. The reset token is kept in page memory only and removed from the address bar after capture. The UI requires an 8–128 character password and confirmation, and the request response does not reveal whether an account exists.

This is code and CI verified. Actual reset-email delivery, callback URL acceptance and successful password replacement still require an end-to-end test against the hosted implementation environment. The reset email must continue to use the saved SMTP sender `support@ekhayatech.co.za`. No SMTP credentials were added to source control.
