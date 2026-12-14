# Coki K53 — Neon Auth and Cloudflare Pages environment

**Status date:** 14 December 2026  
**Repository:** `Luxolog/coki-driving-school`  
**Neon project:** `coki-driving-school` (`twilight-smoke-54931391`)  
**Neon branch:** `main` (`br-broad-firefly-bh4b5iah`)

## Approved application origins

The Neon Auth trusted-origin allowlist includes:

- `https://coki-driving-school.pages.dev` — intended Cloudflare Pages application origin.
- `https://luxolog.github.io` — existing GitHub Pages origin retained for the current application.

Both origins were added and then read back from Neon Auth configuration on 14 December 2026.

## Neon Auth configuration observed

- Auth provider: Better Auth (Neon Auth).
- Email/password authentication: enabled.
- Email verification on sign-up: enabled and required before sign-in.
- Verification method: OTP.
- Automatic sign-in after verification: enabled.
- Password reset revokes existing sessions: enabled.
- Localhost: allowed for development.
- Email provider: Neon shared sender (`auth@mail.myneon.app`, display name `Neon Auth`).

The shared sender is the currently configured provider. A Coki-branded/custom SMTP sender has **not** been configured or tested. Do not record SMTP passwords or other secrets in this repository. Configure a custom sender only when the owner supplies the approved sender address and SMTP credentials.

## Release and deployment boundary

This change only documents the Neon Auth origin configuration. It does not create a Cloudflare Pages project, publish a Pages deployment, change DNS, or deploy to GitHub Pages, Vercel, or production. Those actions remain separate approval gates.

## Owner account

The first owner account is intended for the owner-approved address. Do not create a partial account until the email delivery and secure initial-password / account-activation path are ready. After email configuration is confirmed, create the owner account and assign the owner role, then verify that the owner can complete email verification and sign in.

## CI note

The Ekhaya Security Scanning workflow completed successfully on commit `91970a6532a02eb5d8064482741c7a89cbc319f4`. The Android APK, logo-icon, and control-diagram workflows reported failures on that same push; those failures remain separate follow-up items and are not represented as passing here.
