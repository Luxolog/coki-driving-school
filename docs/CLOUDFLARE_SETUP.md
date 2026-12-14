# Coki Driving School — Cloudflare Pages + Workers

## Architecture
- Cloudflare Pages serves the existing static K53 learning site without replacing its HTML, images, question bank or practice-test files.
- Pages Functions in `functions/` provide same-origin server-side API routes.
- The Pages Functions runtime uses Node.js compatibility.
- Neon Postgres is the system of record; database credentials remain server-side.
- Neon Managed Auth is the identity provider. The application validates bearer tokens using the branch-specific JWKS endpoint.

## Repository configuration
- Repository: `Luxolog/coki-driving-school`
- Implementation branch: `implementation/neon-production-foundation`
- Pages project name in `wrangler.toml`: `coki-driving-school`
- Intended default hostname: `https://coki-driving-school.pages.dev`
- Build output directory: repository root (`.`); no frontend build step is currently required.
- Functions directory: `functions/`
- Compatibility flag: `nodejs_compat`
- The project configuration currently sets `APP_ENV = "development"`.

The project name and hostname are configured/planned, but the Cloudflare Pages project has not yet been verified as created or deployed.

## Local development
1. Install Node.js 20 or later.
2. Run `npm install`.
3. Create an ignored `.dev.vars` file with the implementation environment values:
   - `DATABASE_URL` — pooled Neon connection string for database `coki_driving_school`, application role `coki_app`, implementation branch.
   - `NEON_AUTH_BASE_URL` — implementation branch Neon Auth base URL.
   - `NEON_AUTH_JWKS_URL` — implementation branch JWKS URL.
   - `SA_ID_HMAC_SECRET` — high-entropy server-only HMAC key.
4. Run `npm run check`.
5. Run `npm run build:cloudflare`.
6. Run `npx wrangler pages dev .` to serve the static site and Functions locally.

## Cloudflare Pages runtime variables
Configure these as encrypted runtime variables/secrets in the Coki Pages project when it is created:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Pooled Neon connection for the implementation branch and restricted `coki_app` role |
| `NEON_AUTH_BASE_URL` | Neon Auth base URL for the implementation branch |
| `NEON_AUTH_JWKS_URL` | Neon Auth JWKS endpoint for the implementation branch |
| `SA_ID_HMAC_SECRET` | Server-only key for privacy-preserving SA ID HMAC storage |

`APP_ENV` is currently defined as a non-secret Wrangler variable and remains `development`. Do not switch it to production until the production environment is explicitly approved. Never expose the variables above through browser-visible configuration. Do not commit `.dev.vars`, database credentials, SMTP credentials or HMAC secrets.

## Neon Auth implementation configuration
The implementation branch currently has:
- Email/password authentication enabled; sign-up enabled.
- Email verification required, using one-time passcodes.
- Automatic sign-in after successful verification enabled.
- Password-reset session revocation enabled.
- Application name set to `Coki Driving School`.
- Trusted origins: `https://luxolog.github.io` and `https://coki-driving-school.pages.dev`.
- Localhost allowed for development.
- Standard SMTP provider configured with host `mail.ekhayatech.co.za`, port `465`, secure SSL/TLS, and username/sender `support@ekhayatech.co.za`.
- Sender display name: `Coki Driving School`.

Neon Auth configuration readback confirmed these SMTP settings are saved; the password remains secret and is not stored in this repository. Neon accepted a test-email send request to the designated owner email address, but inbox receipt and the actual delivered From header have not yet been independently confirmed.

Do not add wildcard origins. Add any future preview or custom hostname only after confirming its exact ownership and intended use.

## Verification checklist
- `GET /api/health` returns a generic healthy response when Neon is reachable.
- `GET /api/me` rejects unauthenticated requests and returns only the current user's profile.
- `POST /api/learner/profile` requires an authenticated same-origin request.
- `GET /api/assessments` returns only published assessments to active signed-in learners.
- Assessment start, answer saving, restoration, submission, timeout and scoring are enforced server-side.
- Administrator APIs support learner management, access allocation/revocation, manual payment review, assessment configuration, reporting and audit history.
- Authentication and database errors must not expose secrets or learner personal information.

## K53 content and assessment configuration
The original question sets are retained:
- Demo: 4 questions.
- Test 1: 64 questions.
- Test 2: 64 questions.
- Total: 132 questions; 61 include diagram references.

The owner-approved assessment settings are 60 minutes and a 90% pass mark for Demo, Test 1 and Test 2. All three assessments remain unpublished pending first-owner setup and acceptance.

## First owner account
The designated first owner is `gozongol@gmail.com`. The owner must create the account through the registration flow and complete email verification. After verification, confirm the exact Neon Auth user UUID and follow `docs/FIRST_OWNER_SETUP.md` to promote that account on the implementation branch only. No owner has yet been promoted. Never store the password or session token in Git.

## Release gate
No Cloudflare Pages deployment, preview publication, DNS change, production release or merge to `main` is permitted without the owner's explicit approval. Approval to continue implementation work does not authorise a production release.


## GitHub Actions staging deployment route

The repository now includes `.github/workflows/cloudflare-pages-staging.yml`. It is deliberately manual-only:
- It can run only from `implementation/neon-production-foundation`.
- The workflow requires the exact input `APPROVE` before it proceeds.
- It runs `npm run check` and `npm run build:cloudflare` before deployment.
- It publishes to the Cloudflare Pages branch `coki-staging`, not the production branch.
- It does not deploy on push, pull request, or merge.

Before an authorised staging run, add these repository Actions secrets under GitHub → Settings → Secrets and variables → Actions:
- `CLOUDFLARE_API_TOKEN` — Cloudflare API token scoped to the required Pages project/account permissions.
- `CLOUDFLARE_ACCOUNT_ID` — Cloudflare account ID.

Do not paste either value into chat or commit them to the repository. The Cloudflare Pages project `coki-driving-school` must exist in that account first. The first deployment will create/update the `coki-staging` Pages branch deployment and its preview URL.

The deployment workflow does not configure application runtime secrets. Before the staging site can perform authenticated/database-backed operations, configure the Pages runtime variables listed above (`DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, `SA_ID_HMAC_SECRET`) in the Cloudflare Pages project for the staging environment. Keep these server-side only.

Creating this workflow does not authorise or initiate a deployment. Do not run it until the owner explicitly provides `APPROVE`.


### Exact Cloudflare setup values

Create the Pages project in the Cloudflare dashboard with:
- Project name: `coki-driving-school`
- Production branch: `main` (the workflow deploys only the separate `coki-staging` preview branch).
- Framework preset: None / static site.
- Build command: leave empty for this direct-upload workflow.
- Build output directory: `.`

Create an account-scoped custom API token named `Coki GitHub Actions Staging` with only **Account → Cloudflare Pages → Edit** permission. Cloudflare documents Pages Edit/Pages Write as the permission needed to create Pages projects and publish deployments. Do not grant DNS, Workers, Zone, or Global API Key access for this workflow.

Add the token and the account ID as the two GitHub Actions repository secrets named above. The token value must be entered directly into GitHub's secret field; never send it in chat. Cloudflare's official CI guide describes this token scope and how to locate the account ID: https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/
