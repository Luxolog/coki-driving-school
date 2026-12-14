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
- Current email provider: Neon shared sender, `auth@mail.myneon.app` (development/pre-production only). This does **not** send from the required `support@ekhayatech.co.za` address.

The implementation branch's Neon Auth base URL and JWKS URL are available from Neon configuration. Store these as server-side runtime variables named `NEON_AUTH_BASE_URL` and `NEON_AUTH_JWKS_URL`.

**Required sender identity:** all Coki application emails, including registration OTPs and password-reset messages, must send from `support@ekhayatech.co.za` with display name `Coki Driving School`. The shared Neon sender cannot apply this custom From address: an attempted shared-sender override was ignored and the verified configuration remains `auth@mail.myneon.app`. Before owner registration, configure Neon Auth with the standard SMTP provider using the mailbox's actual SMTP host, port, username and password, and `support@ekhayatech.co.za` as sender. SMTP hostname, port, SSL/TLS mode and username have now been supplied. The mailbox password is still outstanding, so the standard SMTP configuration and delivery test remain blocked. Do not guess the host, use an unverified sender, or place SMTP credentials in Git or public browser variables.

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

The Neon shared email provider cannot enforce that sender address; the provider read-back remained `auth@mail.myneon.app` after the custom sender override attempt. Do not proceed with live owner registration until the standard SMTP provider is configured and a test message confirms delivery from the required address.

Mailbox settings supplied by the owner:
- SMTP hostname: `mail.ekhayatech.co.za`
- SMTP port: `465` (Secure SSL/TLS)
- SMTP username: `support@ekhayatech.co.za`
- Sender address: `support@ekhayatech.co.za`
- Password: still required (the mailbox account's password, or an app password if the provider requires one).

The supplied settings state that SMTP requires authentication. Keep the password out of Git and provide it only through a secure secrets/configuration flow. Once supplied, configure the standard SMTP provider and send a test message to verify delivery and the actual From address.

No SMTP credentials are stored in the repository. No test email has been sent and no production email settings have been changed.


## SMTP details supplied by owner — 14 December 2026

The owner supplied a screenshot showing the following secure outgoing-mail settings for the required sender:
- SMTP server: `mail.ekhayatech.co.za`
- SMTP port: `465`
- Security: Secure SSL/TLS
- Username: `support@ekhayatech.co.za`
- Password: the email account's password

These settings are documented only. The password has not been supplied, no SMTP credentials have been configured, and no test email has been sent.
