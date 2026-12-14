-- Coki Driving School: initial production data model
-- Target: Neon Postgres 17. Apply via reviewed migration workflow.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.admin_members (
  user_id uuid PRIMARY KEY REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner','admin','instructor','support')),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NULL REFERENCES neon_auth."user"(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.learners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  learner_number text NOT NULL UNIQUE,
  id_number_hmac text NULL UNIQUE,
  id_number_last4 char(4) NULL,
  id_number_verified_at timestamptz NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','suspended','completed')),
  approved_at timestamptz NULL,
  approved_by uuid NULL REFERENCES neon_auth."user"(id) ON DELETE SET NULL,
  notes text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.learner_access_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id uuid NOT NULL REFERENCES public.learners(id) ON DELETE CASCADE,
  daily_minutes integer NOT NULL CHECK (daily_minutes BETWEEN 1 AND 1440),
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz NULL,
  is_active boolean NOT NULL DEFAULT true,
  reason text NOT NULL,
  allocated_by uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at IS NULL OR ends_at > starts_at)
);

CREATE TABLE IF NOT EXISTS public.learner_daily_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id uuid NOT NULL REFERENCES public.learners(id) ON DELETE CASCADE,
  usage_date date NOT NULL,
  seconds_used integer NOT NULL DEFAULT 0 CHECK (seconds_used >= 0),
  last_activity_at timestamptz NULL,
  UNIQUE (learner_id, usage_date)
);

CREATE TABLE IF NOT EXISTS public.payment_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id uuid NOT NULL REFERENCES public.learners(id) ON DELETE RESTRICT,
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  currency char(3) NOT NULL DEFAULT 'ZAR',
  payment_method text NOT NULL CHECK (payment_method IN ('cash','eft','card','other')),
  reference text NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','rejected','refunded')),
  proof_storage_key text NULL,
  recorded_by uuid NOT NULL REFERENCES neon_auth."user"(id) ON DELETE RESTRICT,
  reviewed_by uuid NULL REFERENCES neon_auth."user"(id) ON DELETE SET NULL,
  reviewed_at timestamptz NULL,
  notes text NULL,
  paid_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.assessment_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  title text NOT NULL,
  description text NULL,
  question_count integer NOT NULL CHECK (question_count > 0),
  duration_seconds integer NOT NULL CHECK (duration_seconds > 0),
  pass_mark_percent numeric(5,2) NOT NULL CHECK (pass_mark_percent BETWEEN 0 AND 100),
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.assessment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id uuid NOT NULL REFERENCES public.learners(id) ON DELETE RESTRICT,
  assessment_id uuid NOT NULL REFERENCES public.assessment_definitions(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress','submitted','timed_out','cancelled')),
  started_at timestamptz NOT NULL DEFAULT now(),
  deadline_at timestamptz NOT NULL,
  submitted_at timestamptz NULL,
  score integer NULL CHECK (score IS NULL OR score >= 0),
  total_questions integer NOT NULL CHECK (total_questions > 0),
  percentage numeric(5,2) NULL CHECK (percentage IS NULL OR percentage BETWEEN 0 AND 100),
  passed boolean NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (deadline_at > started_at)
);

CREATE TABLE IF NOT EXISTS public.assessment_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id uuid NOT NULL REFERENCES public.assessment_attempts(id) ON DELETE CASCADE,
  question_number integer NOT NULL CHECK (question_number > 0),
  selected_option text NULL,
  is_correct boolean NULL,
  answered_at timestamptz NULL,
  UNIQUE (attempt_id, question_number)
);

CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id bigserial PRIMARY KEY,
  actor_user_id uuid NULL REFERENCES neon_auth."user"(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS learners_status_idx ON public.learners(status);
CREATE INDEX IF NOT EXISTS allocations_active_idx ON public.learner_access_allocations(learner_id, is_active, starts_at, ends_at);
CREATE INDEX IF NOT EXISTS usage_learner_date_idx ON public.learner_daily_usage(learner_id, usage_date);
CREATE INDEX IF NOT EXISTS payments_learner_status_idx ON public.payment_records(learner_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS attempts_learner_created_idx ON public.assessment_attempts(learner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS attempts_status_deadline_idx ON public.assessment_attempts(status, deadline_at);
CREATE INDEX IF NOT EXISTS audit_created_idx ON public.admin_audit_log(created_at DESC);
