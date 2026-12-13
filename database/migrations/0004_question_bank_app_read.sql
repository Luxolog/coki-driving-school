-- Coki Driving School: grant the application role access to the server-owned K53 question bank.
-- Correct-option indexes remain protected by the API response shape; the browser never queries this table directly.
GRANT SELECT ON public.assessment_questions TO coki_app;
