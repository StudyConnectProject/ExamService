const db = require('../config/db');

class QuestionRepository {
  async create(questionData, optionsData, client) {
    const executor = client || db;
    
    const qQuery = `
      INSERT INTO questions (exam_id, question_text, question_type, points, order_index)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *;
    `;
    const qValues = [
      questionData.exam_id,
      questionData.question_text,
      questionData.question_type,
      questionData.points || 1,
      questionData.order_index
    ];
    
    const { rows: qRows } = await executor.query(qQuery, qValues);
    const question = qRows[0];

    const options = [];
    if (optionsData && optionsData.length > 0) {
      for (const opt of optionsData) {
        const oQuery = `
          INSERT INTO answer_options (question_id, option_text, is_correct)
          VALUES ($1, $2, $3)
          RETURNING *;
        `;
        const oValues = [question.id, opt.option_text, opt.is_correct || false];
        const { rows: oRows } = await executor.query(oQuery, oValues);
        options.push(oRows[0]);
      }
    }

    return { ...question, options };
  }

  async findByExamId(examId) {
    const query = `SELECT * FROM questions WHERE exam_id = $1 ORDER BY order_index ASC;`;
    const { rows } = await db.query(query, [examId]);
    
    const questions = [];
    for (const q of rows) {
      const oQuery = `SELECT * FROM answer_options WHERE question_id = $1;`;
      const { rows: oRows } = await db.query(oQuery, [q.id]);
      questions.push({ ...q, options: oRows });
    }
    return questions;
  }

  async findById(id) {
    const query = `SELECT * FROM questions WHERE id = $1;`;
    const { rows } = await db.query(query, [id]);
    if (!rows[0]) return null;

    const oQuery = `SELECT * FROM answer_options WHERE question_id = $1;`;
    const { rows: oRows } = await db.query(oQuery, [id]);
    return { ...rows[0], options: oRows };
  }

  async update(id, questionData, optionsData, client) {
    const executor = client || db;

    // Update question
    const fields = [];
    const values = [];
    let paramIndex = 1;

    for (const [key, value] of Object.entries(questionData)) {
      if (value !== undefined) {
        fields.push(`${key} = $${paramIndex}`);
        values.push(value);
        paramIndex++;
      }
    }

    if (fields.length > 0) {
      const qQuery = `
        UPDATE questions
        SET ${fields.join(', ')}
        WHERE id = $${paramIndex}
        RETURNING *;
      `;
      values.push(id);
      await executor.query(qQuery, values);
    }

    // Update options if provided (replace all logic for simplicity)
    if (optionsData) {
      await executor.query(`DELETE FROM answer_options WHERE question_id = $1;`, [id]);
      for (const opt of optionsData) {
        const oQuery = `
          INSERT INTO answer_options (question_id, option_text, is_correct)
          VALUES ($1, $2, $3);
        `;
        const oValues = [id, opt.option_text, opt.is_correct || false];
        await executor.query(oQuery, oValues);
      }
    }

    return this.findById(id);
  }

  async delete(id) {
    const query = `DELETE FROM questions WHERE id = $1 RETURNING *;`;
    const { rows } = await db.query(query, [id]);
    return rows[0];
  }
}

module.exports = new QuestionRepository();
