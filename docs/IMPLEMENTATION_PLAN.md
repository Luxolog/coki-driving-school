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
4. Practice: imported the existing demo, Test 1 and Test 2 source question sets into Neon (132 questions); original question text, option order, answer indexes and diagram paths retained. Added the learner portal and API-based assessment UI.
5. Timed examination: implemented server-side attempt creation/deadlines, answer persistence, scoring, timeout finalization on attempt restore, and admin deadline extension. Assessment definitions remain unpublished pending owner confirmation of duration/pass mark.
6. Access control: learner status checks, daily time allocation and heartbeat accounting are implemented; frontend heartbeat integration and edge-case tests remain.
7. Admin: APIs for learner search/status, payment records/review, attempt monitoring, deadline extension and assessment configuration are implemented. Admin UI and first-owner promotion remain.
8. Acceptance: login UI integration, SMTP production setup, security review, accessibility/mobile tests, end-to-end tests, Cloudflare project configuration and deployment approval remain.

## Non-negotiable safeguards
- Do not replace or delete existing learning content or original image assets.
- Do not treat browser localStorage as the source of truth for learner identity, time limits, payments or assessment outcomes.
- All privileged database access stays server-side.
- Store SA ID numbers as a keyed HMAC plus last four digits only; validate the 13-digit checksum server-side.
- Every administrator action that changes access, learner status, payment status or assessment configuration is audited.
- Payment recording and confirmation are manual/offline. An administrator confirms receipt of funds, then separately allocates learner study time. Payment confirmation must never grant access automatically. Proof-of-payment upload and payment gateway automation are out of scope unless explicitly requested later.
- No production deployment without explicit owner approval.
- The GitHub Pages deployment failure on 9 Dec 2026 was caused by the deploy step failing to find the uploaded `github-pages` artifact; investigate and correct CI separately from backend implementation.
