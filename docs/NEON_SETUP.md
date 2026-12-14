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
- Current email provider: Neon shared sender, `auth@mail.myneon.app` (development/pre-production only).

The implementation branch's Neon Auth base URL and JWKS URL are available from Neon configuration. Store these as server-side runtime variables named `NEON_AUTH_BASE_URL` and `NEON_AUTH_JWKS_URL`.

A branded production sender has not yet been configured. Before production email delivery, obtain the approved Coki SMTP host, port, username, password and sender address, then configure them in Neon Auth's email provider settings. Do not place SMTP credentials in Git or public browser variables.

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
