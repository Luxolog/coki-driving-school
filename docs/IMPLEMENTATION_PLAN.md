# Coki Driving School — Dedicated implementation plan

## Working branch
- GitHub branch: `implementation/neon-production-foundation`
- Base: `main`
- Neon development branch: `implementation`
- Neon project: `coki-driving-school`

## Build milestones
1. Foundation: Neon Postgres, Managed Auth, migrations, environment separation and server-host decision.
2. Learners: registration, email verification, learner profiles, SA ID checksum validation, approval and secure access.
3. Learning content: preserve the current K53 manual, road-sign artwork, question bank and source order.
4. Practice: complete Test 1, Test 2 and development assessment flows with server-persisted attempts.
5. Timed examination: server-authoritative deadlines, auto-submit, scoring and pass criteria.
6. Access control: daily minutes allocation, usage accounting, expiry, suspension and admin extension.
7. Admin: role-based owner/admin/instructor access, learner search, payments, audit trail, reports and exports.
8. Acceptance: security review, accessibility/mobile tests, data migration checks, end-to-end tests and deployment approval.

## Non-negotiable safeguards
- Do not replace or delete existing learning content or original image assets.
- Do not treat browser localStorage as the source of truth for learner identity, time limits, payments or assessment outcomes.
- All privileged database access stays server-side.
- Store SA ID numbers as a keyed HMAC plus last four digits only; validate the 13-digit checksum server-side.
- Every administrator action that changes access, learner status, payment status or assessment configuration is audited.
- Payment recording is manual/offline unless the client explicitly approves a gateway later.
- No production deployment without explicit owner approval.
- The GitHub Pages deployment failure on 9 Dec 2026 was caused by the deploy step failing to find the uploaded `github-pages` artifact; investigate and correct CI separately from backend implementation.
