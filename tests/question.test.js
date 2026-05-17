const request = require('supertest');
const { app, server } = require('../src/index');
const db = require('../src/config/db');
const jwt = require('jsonwebtoken');

jest.mock('../src/services/notificationPublisher', () => ({
  publish: jest.fn()
}));

const mockToken = jwt.sign({ id: 'user-1' }, process.env.JWT_SECRET || 'secret');
const headers = { Authorization: `Bearer ${mockToken}` };

describe('Question API', () => {
  let draftExamId;
  let publishedExamId;
  let createdQuestionId;

  beforeAll(async () => {
    // Create exams for testing
    const draftRes = await request(app).post('/api/exams').set(headers).send({
      title: 'Draft Exam', course_id: '123e4567-e89b-12d3-a456-426614174000', tutor_id: '123e4567-e89b-12d3-a456-426614174001'
    });
    draftExamId = draftRes.body.data.id;

    const pubRes = await request(app).post('/api/exams').set(headers).send({
      title: 'Pub Exam', course_id: '123e4567-e89b-12d3-a456-426614174000', tutor_id: '123e4567-e89b-12d3-a456-426614174001'
    });
    publishedExamId = pubRes.body.data.id;
    await request(app).patch(`/api/exams/${publishedExamId}/status`).set(headers).send({ status: 'published' });
  });

  afterAll(async () => {
    server.close();
    await db.pool.end();
  });

  it('POST /api/exams/:id/questions con tipo multiple_choice y 2 opciones → 201', async () => {
    const res = await request(app)
      .post(`/api/exams/${draftExamId}/questions`)
      .set(headers)
      .send({
        question_text: 'What is 2+2?',
        question_type: 'multiple_choice',
        order_index: 1,
        options: [
          { option_text: '3', is_correct: false },
          { option_text: '4', is_correct: true }
        ]
      });
    expect(res.statusCode).toEqual(201);
    expect(res.body.success).toBe(true);
    createdQuestionId = res.body.data.id;
  });

  it('POST /api/exams/:id/questions con tipo true_false y != 2 opciones → 400', async () => {
    const res = await request(app)
      .post(`/api/exams/${draftExamId}/questions`)
      .set(headers)
      .send({
        question_text: 'Is the sky blue?',
        question_type: 'true_false',
        order_index: 2,
        options: [
          { option_text: 'True', is_correct: true }
        ]
      });
    expect(res.statusCode).toEqual(400);
    expect(res.body.code).toEqual('TRUE_FALSE_EXACT_OPTIONS');
  });

  it('POST /api/exams/:id/questions en examen con status=published → 400', async () => {
    const res = await request(app)
      .post(`/api/exams/${publishedExamId}/questions`)
      .set(headers)
      .send({
        question_text: 'Valid Q?',
        question_type: 'open',
        order_index: 1
      });
    expect(res.statusCode).toEqual(400);
    expect(res.body.code).toEqual('EXAM_NOT_DRAFT');
  });

  it('PUT /api/exams/:id/questions/:qId actualiza correctamente → 200', async () => {
    const res = await request(app)
      .put(`/api/exams/${draftExamId}/questions/${createdQuestionId}`)
      .set(headers)
      .send({
        question_text: 'What is 3+3?',
        options: [
          { option_text: '6', is_correct: true },
          { option_text: '5', is_correct: false }
        ]
      });
    expect(res.statusCode).toEqual(200);
    expect(res.body.data.question_text).toEqual('What is 3+3?');
  });

  it('DELETE /api/exams/:id/questions/:qId en examen draft → 200', async () => {
    const res = await request(app)
      .delete(`/api/exams/${draftExamId}/questions/${createdQuestionId}`)
      .set(headers);
    expect(res.statusCode).toEqual(200);
    expect(res.body.data.id).toEqual(createdQuestionId);
  });
});
