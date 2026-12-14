-- Owner-approved assessment settings for the Coki implementation environment.
-- Keep all assessments unpublished until first-owner setup and full acceptance are complete.
UPDATE public.assessment_definitions
SET duration_seconds = 3600,
    pass_mark_percent = 90.00,
    updated_at = now()
WHERE code IN ('demo', 'test1', 'test2');
