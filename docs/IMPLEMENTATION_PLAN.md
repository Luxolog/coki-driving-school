# Coki Driving School — Implementation and release plan

## Current working environment
- GitHub branch: `implementation/neon-production-foundation`
- Base branch: `main` (not merged)
- Neon project: `coki-driving-school`
- Neon database branch: `implementation`
- Deployment status: no preview or production deployment has been made.

## Implemented in the repository
1. **Platform foundation:** Neon Postgres and Managed Auth integration, server-side API routes, environment separation, Cloudflare Pages Functions configuration and restricted application database role.
2. **Learner onboarding:** email/password authentication flow, email verification through Neon Auth, learner profile creation, SA ID checksum validation and privacy-preserving HMAC plus last-four storage.
3. **Learner access:** admin approval/status controls, daily study-time allocation, South African timezone usage accounting, access expiry/revocation checks and learner dashboard.
4. **K53 learning content:** 132 imported questions across demo, Test 1 and Test 2, preserving original wording, options, ordering and diagram references. Assessment answer keys remain server-side.
5. **Timed assessments:** server-timed attempts, answer persistence, scoring, deadline enforcement, timeout finalisation, attempt restore/history and admin deadline extension. Recent learner UI changes sequence answer saves and block manual submission while failed saves remain unresolved.
6. **Administration:** live admin workspace for learner directory, learner details, payment recording/review, access allocation, assessment activity/configuration, reports/CSV exports and audit history.
7. **Payments:** manual/offline payment recording and review. Confirming a payment does not grant study access; an administrator separately allocates time.
8. **Owner-approved exam settings:** Demo, Test 1 and Test 2 are configured for 60 minutes and a 90% pass mark in the implementation database; all remain unpublished. The setting is recorded in migration `0008_owner_approved_assessment_settings.sql`.
9. **Quality checks:** automated learner/admin API acceptance tests, syntax checks, Cloudflare Functions bundle build and security scanning. Latest completed checks passed on commit `d41a0fa02776bfe398201839d2a3f082b915519c`, including expanded authentication coverage for the remaining admin routes.

## Remaining work before handover
1. **Exam rules:** duration and pass mark have been confirmed as 60 minutes and 90% for Demo, Test 1 and Test 2. Keep assessments unpublished until owner access and full acceptance are complete.
2. **First owner access:** create and verify the intended owner's Neon Auth account, confirm its UUID, then run the guarded manual promotion procedure in [First Owner Setup](./FIRST_OWNER_SETUP.md). No owner has been promoted yet.
3. **Production email:** choose/confirm the approved Coki sender address and SMTP provider, configure credentials as encrypted hosting secrets, and test verification and password-reset delivery. Do not place secrets in Git.
4. **Database migration:** review and apply migration `0007_one_active_attempt_per_learner.sql` to the implementation branch only after explicit owner approval. It enforces one in-progress attempt per learner.
5. **Environment configuration:** confirm the actual Cloudflare Pages project and production hostname, configure implementation-branch secrets and Neon Auth trusted origins, and verify the Pages/Functions routing. No deployment or DNS changes without explicit approval.
6. **End-to-end acceptance:** test learner registration, verification, sign-in/reset, profile approval, allocation, daily usage, assessment save/restore/submit/timeout, admin payment review, access revocation, reports, mobile/accessibility and email delivery against the implementation environment.
7. **Release decision:** resolve all test findings, record owner acceptance, and obtain explicit approval before any preview or production deployment or merge to `main`.

## Important scope and safeguards
- Keep original K53 learning content, road-sign artwork, question bank and source order intact.
- Do not store full South African ID numbers or expose them in logs.
- All privileged database access remains server-side.
- Admin actions affecting learners, access, payments or assessment configuration must be audited.
- Payment recording and confirmation remain manual/offline; no payment gateway automation or proof-of-payment upload is in scope.
- Do not apply migration `0007`, change production secrets, merge to `main`, change DNS, or deploy without the required explicit approval.
- Android APK packaging is out of scope.
