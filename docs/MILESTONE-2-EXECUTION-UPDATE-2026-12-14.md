# Coki Driving School — Milestone 2 execution update

**Date:** 14 December 2026  
**Repository:** `Luxolog/coki-driving-school`  
**Implementation branch:** `implementation/neon-production-foundation`  
**Neon project:** `coki-driving-school`  
**Neon database branch:** `implementation`

## Approved scope

Continue the complete learner and school-administration platform on the implementation branch only. No merge to `main`, deployment, preview publication, DNS change, production configuration change, or database reset is authorised by this work.

## Implemented in this update

1. Added a partial unique database index so a learner can have no more than one `in_progress` assessment at a time.
2. Updated assessment start to finalize expired attempts and calculate their result before permitting a new attempt.
3. Added an explicit conflict response when a learner already has an active assessment.
4. Added server-side incomplete-answer protection: a manual submission is rejected with HTTP 422 while unanswered questions remain and the deadline is still active.
5. Preserved timed-out submission behavior; unanswered questions count as incorrect when the deadline has expired.
6. Updated learner attempt history to include the server deadline.
7. Updated the learner portal to restore the active assessment from server-side attempt history, not only browser session storage.
8. Added regression tests for the recovery, duplicate-attempt, and incomplete-submission safeguards.
9. Added the acceptance test suite to the normal project check command.

## Neon implementation database verification

- The partial unique index exists on `public.assessment_attempts(learner_id)` with predicate `status = 'in_progress'`.
- No active attempts existed at verification time.
- The implementation database had 0 learner records, 0 Neon Auth users, 0 admin members, 3 unpublished assessment definitions, and 132 imported questions.
- The three assessment definitions remain configured for 60 minutes and a 90% pass mark.
- PostgreSQL successfully parsed/planned the expired-attempt finalization and manual-submission guard queries.

No learner data was reset or changed.

## Automated validation

On the latest code commit `ce90ddd41c9f4069c5ffa30c92b085c167be0dd4`:

- Coki learner/admin acceptance tests: **PASS**.
- Application syntax validation: **PASS**.
- Cloudflare Pages Functions bundle: **PASS**.
- Ekhaya Security Scanning: **PASS**.

The Android APK workflow remains a separate failed check and is not a passing result for this milestone.

## Still outstanding before learner acceptance

- Create and verify the designated first owner account through the Coki registration flow.
- Verify OTP email delivery and owner sign-in.
- Promote the verified first owner on the implementation database only, using the guarded owner setup procedure.
- Verify the owner dashboard and administrative permissions.
- Complete a real learner journey: registration, verification, profile creation, school approval, access allocation, assessment start, answer saving, resume/recovery, incomplete submission rejection, scoring, answer review, timeout, and retake.
- Complete responsive desktop/mobile and accessibility checks.

The implementation environment is not yet hosted for browser acceptance. The Cloudflare Pages project/hostname remains unverified as created. Do not create or publish a preview or production deployment without separate explicit owner approval.

## Current release status

**Milestone 2 is in progress, not launch-ready.** Code and database safeguards have advanced and automated checks pass, but owner activation and end-to-end browser acceptance remain release gates.

## Final pull-request checks

Draft PR [#7](https://github.com/Luxolog/coki-driving-school/pull/7) is open for review and remains unmerged.

- Latest Coki CI on the PR head: **PASS** — project syntax validation, acceptance suite (included in the check command), and Cloudflare Pages Functions bundle completed successfully.
- Secret-history scan: **PASS**.
- Dependency review: **BLOCKED** — GitHub returned `403 Forbidden` from the dependency-review API. This is a repository/API permission blocker, not a reported vulnerable dependency.
- Android APK workflow: **FAIL** — separate auxiliary workflow; not part of the learner platform acceptance path.

The dependency-review permission issue still needs repository dependency-graph/API access attention before treating every repository check as green.
