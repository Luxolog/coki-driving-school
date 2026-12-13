# Coki Driving School — Cloudflare Pages + Workers

## Architecture

- Cloudflare Pages serves the existing static K53 learning site without replacing its HTML, images, question bank or practice-test files.
- Pages Functions in `functions/` provide server-side API routes on the same origin.
- Cloudflare Workers runtime executes the Functions with Node.js compatibility enabled.
- Neon Postgres is the system of record. The browser never receives a database connection string.
- Neon Managed Auth is the identity provider. Server endpoints validate the current auth session before reading or writing learner records.

## Local development

1. Install Node.js 20 or later.
2. Run `npm install`.
3. Create an ignored `.dev.vars` file containing:
   - `DATABASE_URL` — pooled connection string for the Neon implementation branch using `coki_app`.
   - `NEON_AUTH_BASE_URL` — the implementation branch's Neon Auth issuer URL.
   - `NEON_AUTH_JWKS_URL` — the JWKS endpoint URL supplied by Neon for that branch.
   - `SA_ID_HMAC_SECRET` — random high-entropy secret used only on the server.
4. Run `npm run check`.
5. Run `npx wrangler pages dev .` to serve the static site and Functions locally.

## Cloudflare project configuration

Create a Cloudflare Pages project connected to `Luxolog/coki-driving-school` only when the owner authorizes that external setup. Select branch `implementation/neon-production-foundation` for the implementation environment. The current static site has no compile step; the output directory is the repository root (`.`). Functions are discovered from the root `functions/` directory.

Add encrypted runtime variables/secrets in Cloudflare Pages settings:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Pooled Neon connection for `coki_driving_school`, role `coki_app`, implementation branch |
| `NEON_AUTH_BASE_URL` | Neon Managed Auth issuer for the same Neon branch |
| `NEON_AUTH_JWKS_URL` | Managed Auth JWKS endpoint for JWT verification |
| `SA_ID_HMAC_SECRET` | HMAC key; never exposed to the browser |
| `APP_ENV` | Set to `development` until production release is approved |

Do not use the Neon owner connection string for application traffic. Do not commit `.dev.vars`, database credentials, SMTP credentials or HMAC secrets.

## Auth origins

Neon Auth currently trusts the GitHub Pages origin for development. Before testing a Cloudflare preview, add that exact HTTPS origin to the Neon implementation branch's trusted domains. Add the final custom domain only after the hostname is confirmed. Do not use wildcard assumptions.

## Verification checklist

- `GET /api/health` returns a generic healthy response when Neon is reachable.
- `GET /api/me` rejects unauthenticated requests and returns only the current user's profile.
- `POST /api/learner/profile` requires an authenticated same-origin request.
- Full SA ID values are never stored or logged; only HMAC and last four digits are stored.
- Database operations use parameterized Neon queries and the restricted `coki_app` role.
- Existing K53 manual, question bank and practice-test routes remain accessible.
- Preview and production deployments remain disabled until explicit owner approval.

## First owner account

The first verified owner account must be explicitly promoted by a trusted project owner after account creation. Insert that verified Neon Auth user UUID into `public.admin_members` with role `owner` using a reviewed, private database operation. Do not expose a public owner-registration endpoint and do not hard-code an owner email in application code. Once the owner exists, all further role changes should be performed through audited administrator workflows.

## Release gate

No deployment has been performed as part of this implementation. Do not run `wrangler pages deploy`, `wrangler deploy`, create a preview deployment, change DNS, or promote a production build without the owner's explicit approval.
