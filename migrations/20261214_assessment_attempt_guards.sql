-- Coki Milestone 2: enforce at most one live assessment attempt per learner.
-- Safe additive guard; expired attempts are closed by the start endpoint before a new attempt is created.
CREATE UNIQUE INDEX IF NOT EXISTS assessment_attempts_one_in_progress_per_learner
  ON public.assessment_attempts (learner_id)
  WHERE status = 'in_progress';
