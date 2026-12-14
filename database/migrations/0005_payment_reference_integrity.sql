-- Coki Driving School: prevent reuse of non-empty payment references.
-- References are compared case-insensitively across payment methods.
CREATE UNIQUE INDEX IF NOT EXISTS payment_reference_unique_idx
  ON public.payment_records (lower(btrim(reference)))
  WHERE reference IS NOT NULL AND btrim(reference) <> '';
