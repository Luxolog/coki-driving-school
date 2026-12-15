-- Coki Driving School: separate database ownership from the application runtime role.
-- REVIEWED PREPARATION ONLY. Do not execute until the owner explicitly approves.
-- Run against the implementation branch as cloud_admin (or an equivalent Neon
-- administrative role). This is intentionally not part of automated CI.
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'coki_owner') THEN
    CREATE ROLE coki_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
  ELSIF EXISTS (
    SELECT 1 FROM pg_roles
    WHERE rolname = 'coki_owner'
      AND (rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole)
  ) THEN
    RAISE EXCEPTION 'Existing coki_owner role is not a safe non-login owner role';
  END IF;
END
$$;

-- Temporarily make the runtime role a member so PostgreSQL permits the
-- ownership transfer. Membership is removed before the transaction commits.
GRANT coki_owner TO coki_app;
REASSIGN OWNED BY coki_app TO coki_owner;
REVOKE coki_owner FROM coki_app;

-- The runtime connection must not be able to create databases or roles.
ALTER ROLE coki_app NOCREATEDB NOCREATEROLE;

-- Grant only the data operations used by the application.
GRANT CONNECT ON DATABASE coki_driving_school TO coki_app;
REVOKE CREATE, TEMPORARY ON DATABASE coki_driving_school FROM coki_app;
GRANT USAGE ON SCHEMA public TO coki_app;
REVOKE CREATE ON SCHEMA public FROM coki_app;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO coki_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO coki_app;

-- Role assignments are security-sensitive. The application may read roles
-- to authorize requests but must never grant itself or another user a role.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.admin_members FROM coki_app;
GRANT SELECT ON TABLE public.admin_members TO coki_app;

-- Future tables and sequences created by the owner/migration role receive
-- application DML privileges without making the runtime role an owner.
ALTER DEFAULT PRIVILEGES FOR ROLE coki_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO coki_app;
ALTER DEFAULT PRIVILEGES FOR ROLE coki_owner IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO coki_app;

COMMIT;

-- Post-migration verification (run read-only):
-- SELECT rolname, rolsuper, rolcreatedb, rolcreaterole
-- FROM pg_roles WHERE rolname IN ('coki_app','coki_owner');
-- SELECT has_table_privilege('coki_app','public.admin_members','SELECT') AS can_read_roles,
--        has_table_privilege('coki_app','public.admin_members','INSERT') AS can_insert_roles,
--        has_table_privilege('coki_app','public.learners','UPDATE') AS can_update_learners;
-- Expected: coki_app has no CREATEDB/CREATEROLE, can_read_roles=true,
-- can_insert_roles=false, can_update_learners=true.
