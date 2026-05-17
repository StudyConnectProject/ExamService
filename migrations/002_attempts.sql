-- 002_attempts.sql — Evaluación: intentos de examen y respuestas del estudiante.

CREATE TABLE IF NOT EXISTS exam_attempts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  exam_id UUID NOT NULL,
  student_id UUID NOT NULL,
  score INT NOT NULL DEFAULT 0,
  passed BOOLEAN NOT NULL DEFAULT false,
  submitted_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT fk_attempt_exam
    FOREIGN KEY(exam_id)
    REFERENCES exams(id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_attempts_exam_id ON exam_attempts(exam_id);
CREATE INDEX IF NOT EXISTS idx_attempts_student_id ON exam_attempts(student_id);

CREATE TABLE IF NOT EXISTS attempt_answers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  attempt_id UUID NOT NULL,
  question_id UUID NOT NULL,
  selected_option_id UUID,
  answer_text TEXT,
  is_correct BOOLEAN,
  points_awarded INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_answer_attempt
    FOREIGN KEY(attempt_id)
    REFERENCES exam_attempts(id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_attempt_answers_attempt_id ON attempt_answers(attempt_id);
