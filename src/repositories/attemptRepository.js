const db = require('../config/db');

class AttemptRepository {
  // Crea un intento y sus respuestas en una transacción.
  async create(attemptData, answers) {
    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');

      const { rows } = await client.query(
        `INSERT INTO exam_attempts (exam_id, student_id, score, passed)
         VALUES ($1, $2, $3, $4) RETURNING *;`,
        [attemptData.exam_id, attemptData.student_id, attemptData.score, attemptData.passed]
      );
      const attempt = rows[0];

      for (const ans of answers) {
        await client.query(
          `INSERT INTO attempt_answers
             (attempt_id, question_id, selected_option_id, answer_text, is_correct, points_awarded)
           VALUES ($1, $2, $3, $4, $5, $6);`,
          [
            attempt.id,
            ans.question_id,
            ans.selected_option_id || null,
            ans.answer_text || null,
            ans.is_correct,
            ans.points_awarded,
          ]
        );
      }

      await client.query('COMMIT');
      return attempt;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  // Historial de intentos de un estudiante, con datos del examen.
  async findByStudent(studentId) {
    const { rows } = await db.query(
      `SELECT a.*, e.title AS exam_title, e.course_id, e.tutor_id, e.passing_score
       FROM exam_attempts a
       JOIN exams e ON e.id = a.exam_id
       WHERE a.student_id = $1
       ORDER BY a.submitted_at DESC;`,
      [studentId]
    );
    return rows;
  }

  // Intentos sobre un examen (vista del tutor).
  async findByExam(examId) {
    const { rows } = await db.query(
      `SELECT * FROM exam_attempts WHERE exam_id = $1 ORDER BY submitted_at DESC;`,
      [examId]
    );
    return rows;
  }

  async findById(attemptId) {
    const { rows } = await db.query(
      `SELECT a.*, e.title AS exam_title, e.course_id, e.tutor_id, e.passing_score
       FROM exam_attempts a
       JOIN exams e ON e.id = a.exam_id
       WHERE a.id = $1;`,
      [attemptId]
    );
    return rows[0] || null;
  }

  async findAnswers(attemptId) {
    const { rows } = await db.query(
      `SELECT * FROM attempt_answers WHERE attempt_id = $1;`,
      [attemptId]
    );
    return rows;
  }
}

module.exports = new AttemptRepository();
