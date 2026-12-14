-- Coki Driving School: learner profile fields and application-role grants
-- Apply after 0001_initial_schema.sql and the assessment question bank migration.
ALTER TABLE public.learners
  ADD COLUMN IF NOT EXISTS full_name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS phone text NULL;

ALTER TABLE public.learners
  ADD CONSTRAINT learners_full_name_length_check
  CHECK (char_length(full_name) BETWEEN 2 AND 120);

GRANT USAGE ON SCHEMA public TO coki_app;
GRANT SELECT, INSERT, UPDATE ON
  public.learners,
  public.learner_access_allocations,
  public.learner_daily_usage,
  public.payment_records,
  public.assessment_definitions,
  public.assessment_attempts,
  public.assessment_answers,
  public.admin_members
TO coki_app;
GRANT SELECT, INSERT ON public.admin_audit_log TO coki_app;
GRANT USAGE, SELECT ON SEQUENCE public.admin_audit_log_id_seq TO coki_app;
