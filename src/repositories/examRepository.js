const db = require('../config/db');

class ExamRepository {
  async create(examData) {
    const { title, description, course_id, tutor_id, time_limit_min, passing_score } = examData;
    const query = `
      INSERT INTO exams (title, description, course_id, tutor_id, time_limit_min, passing_score)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *;
    `;
    const values = [title, description, course_id, tutor_id, time_limit_min, passing_score || 60];
    const { rows } = await db.query(query, values);
    return rows[0];
  }

  async findAll(filters) {
    let query = `SELECT * FROM exams WHERE 1=1`;
    const values = [];
    let paramIndex = 1;

    if (filters.course_id) {
      query += ` AND course_id = $${paramIndex}`;
      values.push(filters.course_id);
      paramIndex++;
    }
    if (filters.status) {
      query += ` AND status = $${paramIndex}`;
      values.push(filters.status);
      paramIndex++;
    }
    if (filters.tutor_id) {
      query += ` AND tutor_id = $${paramIndex}`;
      values.push(filters.tutor_id);
      paramIndex++;
    }

    query += ` ORDER BY created_at DESC;`;
    const { rows } = await db.query(query, values);
    return rows;
  }

  async findById(id) {
    const query = `SELECT * FROM exams WHERE id = $1;`;
    const { rows } = await db.query(query, [id]);
    return rows[0];
  }

  async update(id, updateData) {
    const fields = [];
    const values = [];
    let paramIndex = 1;

    for (const [key, value] of Object.entries(updateData)) {
      if (value !== undefined) {
        fields.push(`${key} = $${paramIndex}`);
        values.push(value);
        paramIndex++;
      }
    }

    if (fields.length === 0) return this.findById(id);

    fields.push(`updated_at = NOW()`);
    
    const query = `
      UPDATE exams
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *;
    `;
    values.push(id);
    
    const { rows } = await db.query(query, values);
    return rows[0];
  }

  async delete(id) {
    const query = `DELETE FROM exams WHERE id = $1 RETURNING *;`;
    const { rows } = await db.query(query, [id]);
    return rows[0];
  }

  async updateStatus(id, status) {
    const query = `
      UPDATE exams
      SET status = $1, updated_at = NOW()
      WHERE id = $2
      RETURNING *;
    `;
    const { rows } = await db.query(query, [status, id]);
    return rows[0];
  }
}

module.exports = new ExamRepository();
