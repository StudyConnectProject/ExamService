const request = require('supertest');
const { app, server } = require('../src/index');
const db = require('../src/config/db');
const jwt = require('jsonwebtoken');

jest.mock('../src/services/notificationPublisher', () => ({
  publish: jest.fn()
}));

const mockToken = jwt.sign({ id: 'user-1' }, process.env.JWT_SECRET || 'secret');
const headers = { Authorization: `Bearer ${mockToken}` };

describe('Exam API', () => {
  beforeAll(async () => {
    // Basic setup if needed, using a transaction would be ideal but for simplicity we rely on clean state
  });

  afterAll(async () => {
    server.close();
    await db.pool.end();
  });

  let createdExamId;

  it('POST /api/exams con body válido → 201', async () => {
    const res = await request(app)
      .post('/api/exams')
      .set(headers)
      .send({
        title: 'Math Exam',
        course_id: '123e4567-e89b-12d3-a456-426614174000',
        tutor_id: '123e4567-e89b-12d3-a456-426614174001',
        time_limit_min: 60
      });
    expect(res.statusCode).toEqual(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBeDefined();
    createdExamId = res.body.data.id;
  });

  it('POST /api/exams sin campos requeridos → 400', async () => {
    const res = await request(app)
      .post('/api/exams')
      .set(headers)
      .send({});
    expect(res.statusCode).toEqual(400);
    expect(res.body.code).toEqual('VALIDATION_ERROR');
  });

  it('GET /api/exams con filtro course_id → 200', async () => {
    const res = await request(app)
      .get('/api/exams?course_id=123e4567-e89b-12d3-a456-426614174000')
      .set(headers);
    expect(res.statusCode).toEqual(200);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('PUT /api/exams/:id con datos válidos → 200', async () => {
    const res = await request(app)
      .put(`/api/exams/${createdExamId}`)
      .set(headers)
      .send({ title: 'Updated Math Exam' });
    expect(res.statusCode).toEqual(200);
    expect(res.body.data.title).toEqual('Updated Math Exam');
  });

  it('PATCH /api/exams/:id/status draft→published válido → 200', async () => {
    const res = await request(app)
      .patch(`/api/exams/${createdExamId}/status`)
      .set(headers)
      .send({ status: 'published' });
    expect(res.statusCode).toEqual(200);
    expect(res.body.data.status).toEqual('published');
  });

  it('PATCH /api/exams/:id/status con transición inválida → 400', async () => {
    // Already published, so changing to draft should fail
    const res = await request(app)
      .patch(`/api/exams/${createdExamId}/status`)
      .set(headers)
      .send({ status: 'draft' });
    expect(res.statusCode).toEqual(400);
    expect(res.body.code).toEqual('INVALID_STATUS_TRANSITION');
  });

  it('DELETE /api/exams/:id con status=published → 400', async () => {
    const res = await request(app)
      .delete(`/api/exams/${createdExamId}`)
      .set(headers);
    expect(res.statusCode).toEqual(400);
    expect(res.body.code).toEqual('INVALID_STATUS_DELETE');
  });
});
