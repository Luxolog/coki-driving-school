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

Do not commit database credentials. Keep pooled `DATABASE_URL` and direct `DATABASE_URL_UNPOOLED` in the hosting provider's encrypted environment-variable store. Use the pooled URL for app traffic and direct URL for schema migrations.

## Authentication
Neon Managed Auth (Better Auth) is provisioned on the default branch and copied to the implementation branch. Email/password sign-in is enabled on the implementation branch with email OTP verification required. The GitHub Pages origin is currently trusted for development. Add the final production origin only after the production hostname and hosting target are confirmed.

Neon's shared email sender is for development/pre-production only. Configure the approved Coki/Ekhaya SMTP sender before production email verification. Do not put SMTP credentials in source control.

## Data model
Migration `database/migrations/0001_initial_schema.sql` creates:
- Admin membership and role records.
- Learner profiles with privacy-preserving SA ID storage fields.
- Admin-controlled daily access allocations and daily usage.
- Manual payment recording and review.
- Assessment definitions, timed attempts, answers and audit events.

The SA ID must be validated server-side using the official 13-digit checksum rules. Store only an HMAC and last four digits; never persist the full ID number or expose it in logs. The HMAC key must be a server-only secret.

## Required environment variables
- `DATABASE_URL`: pooled Neon connection string.
- `DATABASE_URL_UNPOOLED`: direct Neon connection string for migrations.
- `NEON_AUTH_BASE_URL`: branch-specific Neon Auth issuer URL.
- `NEON_AUTH_JWKS_URL`: branch-specific Neon Auth JWKS endpoint URL.
- `NEON_AUTH_COOKIE_SECRET`: generate a strong random secret if required by the chosen server integration.
- `SA_ID_HMAC_SECRET`: strong server-only HMAC key.

Never use `NEXT_PUBLIC_` for database credentials, HMAC secrets, or server keys.

## Deployment constraint
The existing GitHub Pages site is static and cannot host trusted server-side database operations. Keep the current public learning pages intact while selecting a server-capable host for authenticated learner/admin routes and APIs. Do not publish credentials or connect a browser directly to the privileged Postgres connection.
