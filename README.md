# Coki Driving School

Coki Driving School is a South African K53 learner-preparation platform. The existing static learning experience remains the public content layer; authenticated learner and school-administration features are being added on Cloudflare Pages Functions with Neon Postgres and Neon Managed Auth.

## Current implementation

- Existing K53 manual, road-sign study pages, question bank and practice-test content are retained.
- Cloudflare Pages configuration and server-side Pages Functions are in place.
- Neon Postgres stores learner profiles, access allocations, daily usage, payments, assessments, attempts, answers and audit events.
- Neon Managed Auth is the identity provider.
- API foundation includes database health, same-origin Neon Auth proxy, learner registration/session restoration, daily study-time tracking, live school administration, manual payment review and server-timed assessment workflows.
- Payments are recorded manually by school staff. An authorised administrator confirms a payment only after funds are received, then separately allocates learner study time from the Learner directory. Payment confirmation never grants access automatically; proof-of-payment uploads and payment gateway automation are not part of this workflow.
- Added a learner portal and a live admin workspace; the existing admin preview remains clearly separate and is not treated as live.
- The original demo, Test 1 and Test 2 question sets are imported into Neon unchanged: 132 questions across the three sets, including source diagram references. Answer keys remain server-side.
- Demo, Test 1 and Test 2 are configured for 60 minutes and a 90% pass mark in the implementation environment. All remain unpublished until first-owner setup and acceptance.
- Learner ID numbers are checksum-validated server-side and stored only as keyed HMAC plus last four digits.

## Development

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run check
npm run build:cloudflare
npx wrangler pages dev .
```

Set local secrets in an ignored `.dev.vars` file (never commit it):

```dotenv
DATABASE_URL=postgresql://...
NEON_AUTH_BASE_URL=https://...neonauth.../coki_driving_school/auth
NEON_AUTH_JWKS_URL=https://...neonauth.../coki_driving_school/auth/.well-known/jwks.json
SA_ID_HMAC_SECRET=...
```

## Cloudflare Pages environment

The configured Pages project name is `coki-driving-school`; its intended default hostname is `https://coki-driving-school.pages.dev`. The project and hostname have not yet been confirmed as created or deployed.

Configure these encrypted variables/secrets in the implementation Pages project when it is created:

- `DATABASE_URL` — pooled Neon connection string for the implementation branch, using role `coki_app`.
- `NEON_AUTH_BASE_URL` — branch-specific Neon Auth issuer URL.
- `NEON_AUTH_JWKS_URL` — branch-specific Neon Auth JWKS endpoint URL.
- `SA_ID_HMAC_SECRET` — high-entropy server-only HMAC key.
- `APP_ENV` — keep `development` for implementation; do not switch to production without explicit approval.

The implementation branch's Neon Auth trusted origins include `https://luxolog.github.io` and the planned Pages origin `https://coki-driving-school.pages.dev`. Do not expose any server-side values as public browser variables. Do not commit credentials.

## API routes

- `GET /api/health` — service/database connectivity check; no secrets or learner data returned.
- `GET /api/me` — verifies the Neon Managed Auth bearer token and returns the signed-in user's learner profile/access summary.
- `POST /api/learner/profile` — creates a pending learner profile for the authenticated user.

## Branch and release policy

Implementation work is on `implementation/neon-production-foundation`. The Neon development database branch is `implementation`. No Cloudflare Pages project deployment, Worker deployment, preview publication, DNS change or production release is permitted without the owner's explicit approval.

See [Cloudflare implementation notes](docs/CLOUDFLARE_SETUP.md), [Neon setup](docs/NEON_SETUP.md), and [implementation plan](docs/IMPLEMENTATION_PLAN.md).
