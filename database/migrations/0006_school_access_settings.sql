-- Configurable school policy for payment-triggered learner access.
-- Automatic allocation remains disabled until the school owner explicitly configures it.
CREATE TABLE IF NOT EXISTS public.school_access_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton = true),
  auto_allocate_on_payment boolean NOT NULL DEFAULT false,
  daily_minutes integer NULL CHECK (daily_minutes IS NULL OR daily_minutes BETWEEN 1 AND 1440),
  duration_days integer NULL CHECK (duration_days IS NULL OR duration_days BETWEEN 1 AND 365),
  updated_by uuid NULL REFERENCES neon_auth."user"(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    auto_allocate_on_payment = false
    OR (daily_minutes IS NOT NULL AND duration_days IS NOT NULL)
  )
);
INSERT INTO public.school_access_settings (singleton, auto_allocate_on_payment)
VALUES (true, false)
ON CONFLICT (singleton) DO NOTHING;
