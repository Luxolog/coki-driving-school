-- Coki K53 source question bank and server-owned answer keys.
CREATE TABLE IF NOT EXISTS public.assessment_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL REFERENCES public.assessment_definitions(id) ON DELETE CASCADE,
  question_number integer NOT NULL CHECK (question_number > 0),
  source_question_id integer NOT NULL,
  prompt text NOT NULL,
  options jsonb NOT NULL CHECK (jsonb_typeof(options) = 'array' AND jsonb_array_length(options) >= 2),
  correct_option_index integer NOT NULL CHECK (correct_option_index >= 0),
  category text NOT NULL,
  diagram_images jsonb NOT NULL DEFAULT '[]'::jsonb,
  diagram_mode text NULL,
  source_order integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (assessment_id, question_number),
  CHECK (correct_option_index < jsonb_array_length(options))
);
CREATE INDEX IF NOT EXISTS assessment_questions_order_idx
  ON public.assessment_questions(assessment_id, source_order);
ALTER TABLE public.assessment_answers
  ADD COLUMN IF NOT EXISTS question_id uuid REFERENCES public.assessment_questions(id) ON DELETE RESTRICT;
CREATE UNIQUE INDEX IF NOT EXISTS assessment_answers_question_id_idx
  ON public.assessment_answers(attempt_id, question_id) WHERE question_id IS NOT NULL;
