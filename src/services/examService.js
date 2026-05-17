const examRepository = require('../repositories/examRepository');
const questionRepository = require('../repositories/questionRepository');
const notificationPublisher = require('./notificationPublisher');
const { EXAM_STATUS, QUESTION_TYPES } = require('../domain/constants');
const db = require('../config/db');

class ExamService {
  async createExam(examData) {
    const exam = await examRepository.create(examData);
    
    // Fire and forget
    notificationPublisher.publish({
      event: 'exam.created',
      examId: exam.id,
      courseId: exam.course_id,
      tutorId: exam.tutor_id,
      title: exam.title,
      timestamp: new Date().toISOString()
    });

    return exam;
  }

  async getExams(filters) {
    return await examRepository.findAll(filters);
  }

  async getExamById(id) {
    const exam = await examRepository.findById(id);
    if (!exam) return null;

    const questions = await questionRepository.findByExamId(id);
    return { ...exam, questions };
  }

  async updateExam(id, updateData) {
    return await examRepository.update(id, updateData);
  }

  async deleteExam(id) {
    const exam = await examRepository.findById(id);
    if (!exam) throw new Error('NOT_FOUND');
    if (exam.status !== EXAM_STATUS.DRAFT) {
      throw new Error('INVALID_STATUS_DELETE');
    }
    return await examRepository.delete(id);
  }

  async changeExamStatus(id, newStatus) {
    const exam = await examRepository.findById(id);
    if (!exam) throw new Error('NOT_FOUND');

    const currentStatus = exam.status;
    
    if (currentStatus === EXAM_STATUS.DRAFT && newStatus !== EXAM_STATUS.PUBLISHED) {
      throw new Error('INVALID_STATUS_TRANSITION');
    }
    if (currentStatus === EXAM_STATUS.PUBLISHED && newStatus !== EXAM_STATUS.CLOSED) {
      throw new Error('INVALID_STATUS_TRANSITION');
    }
    if (currentStatus === EXAM_STATUS.CLOSED) {
      throw new Error('INVALID_STATUS_TRANSITION');
    }

    const updatedExam = await examRepository.updateStatus(id, newStatus);

    if (newStatus === EXAM_STATUS.PUBLISHED) {
      notificationPublisher.publish({
        event: 'exam.published',
        examId: updatedExam.id,
        courseId: updatedExam.course_id,
        tutorId: updatedExam.tutor_id,
        title: updatedExam.title,
        timestamp: new Date().toISOString()
      });
    }

    return updatedExam;
  }

  // --- Questions ---

  validateQuestionOptions(type, options) {
    if (!options) options = [];
    
    if (type === QUESTION_TYPES.MULTIPLE_CHOICE && options.length < 2) {
      throw new Error('MULTIPLE_CHOICE_MIN_OPTIONS');
    }
    if (type === QUESTION_TYPES.TRUE_FALSE && options.length !== 2) {
      throw new Error('TRUE_FALSE_EXACT_OPTIONS');
    }

    if (type !== QUESTION_TYPES.OPEN) {
      const correctCount = options.filter(o => o.is_correct).length;
      if (correctCount > 1) {
        throw new Error('ONLY_ONE_CORRECT_OPTION');
      }
    }
  }

  async addQuestion(examId, questionData, optionsData) {
    const exam = await examRepository.findById(examId);
    if (!exam) throw new Error('NOT_FOUND');
    if (exam.status !== EXAM_STATUS.DRAFT) {
      throw new Error('EXAM_NOT_DRAFT');
    }

    this.validateQuestionOptions(questionData.question_type, optionsData);

    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      const question = await questionRepository.create({ ...questionData, exam_id: examId }, optionsData, client);
      await client.query('COMMIT');
      return question;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async updateQuestion(examId, questionId, questionData, optionsData) {
    const exam = await examRepository.findById(examId);
    if (!exam) throw new Error('NOT_FOUND');
    if (exam.status !== EXAM_STATUS.DRAFT) {
      throw new Error('EXAM_NOT_DRAFT');
    }

    const existingQ = await questionRepository.findById(questionId);
    if (!existingQ || existingQ.exam_id !== examId) throw new Error('QUESTION_NOT_FOUND');

    const typeToValidate = questionData.question_type || existingQ.question_type;
    const optsToValidate = optionsData || existingQ.options;
    
    this.validateQuestionOptions(typeToValidate, optsToValidate);

    const client = await db.pool.connect();
    try {
      await client.query('BEGIN');
      const updated = await questionRepository.update(questionId, questionData, optionsData, client);
      await client.query('COMMIT');
      return updated;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async deleteQuestion(examId, questionId) {
    const exam = await examRepository.findById(examId);
    if (!exam) throw new Error('NOT_FOUND');
    if (exam.status !== EXAM_STATUS.DRAFT) {
      throw new Error('EXAM_NOT_DRAFT');
    }

    const existingQ = await questionRepository.findById(questionId);
    if (!existingQ || existingQ.exam_id !== examId) throw new Error('QUESTION_NOT_FOUND');

    return await questionRepository.delete(questionId);
  }
}

module.exports = new ExamService();
