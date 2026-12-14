-- A learner may have only one in-progress assessment at a time.
-- This also closes the race where two concurrent start requests both pass an application-level check.
CREATE UNIQUE INDEX IF NOT EXISTS assessment_attempts_one_in_progress_per_learner_idx
  ON public.assessment_attempts (learner_id)
  WHERE status = 'in_progress';
