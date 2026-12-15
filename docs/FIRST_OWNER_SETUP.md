# Coki Driving School — First owner setup

This is a one-time, manually reviewed setup step for the implementation environment. There is intentionally no public owner-registration endpoint.

## Before starting
1. The designated first-owner email is `gozongol@gmail.com`.
2. Create the account through the Coki learner sign-in page using that email address.
3. Complete Neon email verification for that account.
4. Obtain the user's UUID from the Neon Auth user record. Do not share database credentials or session tokens.

The account has not yet been registered or promoted. The owner must control the password and verification process.

## Verify the account
Run this read-only query in the **Coki implementation branch** database, replacing the email with the confirmed owner email:

```sql
SELECT id, name, email, "emailVerified"
FROM neon_auth."user"
WHERE lower(email) = lower('gozongol@gmail.com');
```

Proceed only if exactly one row is returned and `emailVerified = true`. Record the UUID for the reviewed promotion step.

## Promote the first owner
Run only after the account and UUID have been independently confirmed. This guarded transaction refuses to promote an unverified account or add a second owner.

```sql
BEGIN;

DO $
DECLARE
  target_user_id uuid := 'REPLACE-WITH-VERIFIED-USER-UUID';
  verified boolean;
  existing_owners integer;
BEGIN
  -- Serialize first-owner bootstrap attempts so two concurrent operators
  -- cannot both observe an empty owner table and promote separate accounts.
  PERFORM pg_advisory_xact_lock(hashtextextended('coki:first-owner-bootstrap', 0));

  SELECT "emailVerified" INTO verified
  FROM neon_auth."user"
  WHERE id = target_user_id
  FOR UPDATE;

  IF verified IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Owner account not found or email is not verified';
  END IF;

  SELECT count(*) INTO existing_owners
  FROM public.admin_members
  WHERE role = 'owner';

  IF existing_owners > 0 THEN
    RAISE EXCEPTION 'An owner already exists; use the audited role-management process';
  END IF;

  INSERT INTO public.admin_members (user_id, role)
  VALUES (target_user_id, 'owner');
END $;

COMMIT;
```

Replace the UUID with the exact value from the verified lookup. Review the target branch and user identity before running. Do not run this against the default/production branch during development.

## Database role requirement

The prepared least-privilege migration separates `coki_app` from database ownership. Once that migration has been approved and applied, the guarded owner-promotion transaction below must be run using the Neon administrative/migration role (for example `cloud_admin`), not the application runtime role `coki_app`. The runtime role is intentionally read-only on `admin_members` and must not be able to grant owner access.

## Verify owner access
Sign out and sign in again at the Coki admin workspace. Confirm that the dashboard and owner-only assessment configuration are available. Verify the new owner appears in the admin membership table.

## Safeguards
- Never expose a public endpoint that lets a visitor self-assign the owner role.
- Never commit credentials, session tokens, or personal account data.
- If an owner already exists, stop; do not insert another owner through this bootstrap script.
- This script has not been executed. It is a reviewed runbook, not a completed owner promotion.

## Current implementation-branch readiness check — 14 December 2026

The implementation branch was checked read-only:
- Neon Auth email/password sign-up is enabled.
- Email verification is required and uses OTP.
- Automatic sign-in after successful verification is enabled.
- Standard SMTP provider settings are saved and read back: `mail.ekhayatech.co.za`, port `465`, secure SSL/TLS, sender `support@ekhayatech.co.za`, display name `Coki Driving School`.
- Neon accepted a test-email send request to the designated owner email. Inbox receipt and the delivered From header have not yet been independently confirmed.
- The implementation branch currently has zero Auth users, zero admin members, zero learner profiles, and zero audit events.
- No first owner has been created or promoted.

The first-owner promotion procedure takes a transaction-scoped advisory lock before checking for an existing owner, preventing concurrent first-owner bootstrap operations.

**Next manual gate:** the designated owner must register through the actual Coki application, receive and enter the OTP, and confirm the verified account. Only then can the guarded owner promotion be run against the implementation database. Do not create an Auth user through an administrative API as a substitute for the owner's password and OTP verification.
