const examRepository = require('../repositories/examRepository');
const questionRepository = require('../repositories/questionRepository');
const attemptRepository = require('../repositories/attemptRepository');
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

  // --- Evaluación (intentos del estudiante) ---

  // Devuelve el examen para presentarlo, ocultando qué opción es la correcta.
  async getExamForTaking(id) {
    const exam = await examRepository.findById(id);
    if (!exam) throw new Error('NOT_FOUND');

    const questions = await questionRepository.findByExamId(id);
    const safeQuestions = questions.map((q) => ({
      ...q,
      options: (q.options || []).map(({ is_correct, ...rest }) => rest),
    }));
    return { ...exam, questions: safeQuestions };
  }

  // Califica y registra un intento. Auto-califica multiple_choice y true_false;
  // las preguntas 'open' se guardan pero no puntúan automáticamente.
  async submitAttempt(examId, studentId, answers) {
    const exam = await examRepository.findById(examId);
    if (!exam) throw new Error('NOT_FOUND');
    if (exam.status !== EXAM_STATUS.PUBLISHED) {
      throw new Error('EXAM_NOT_PUBLISHED');
    }

    const questions = await questionRepository.findByExamId(examId);
    const given = Array.isArray(answers) ? answers : [];

    let totalPoints = 0;
    let earnedPoints = 0;
    const gradedAnswers = [];

    for (const q of questions) {
      const ans = given.find((a) => a.question_id === q.id);

      if (q.question_type === QUESTION_TYPES.OPEN) {
        gradedAnswers.push({
          question_id: q.id,
          selected_option_id: null,
          answer_text: ans ? ans.answer_text || '' : '',
          is_correct: null,
          points_awarded: 0,
        });
        continue;
      }

      totalPoints += q.points;
      const selectedId = ans ? ans.selected_option_id || null : null;
      const correctOption = (q.options || []).find((o) => o.is_correct);
      const isCorrect = !!(selectedId && correctOption && selectedId === correctOption.id);
      const pointsAwarded = isCorrect ? q.points : 0;
      earnedPoints += pointsAwarded;

      gradedAnswers.push({
        question_id: q.id,
        selected_option_id: selectedId,
        answer_text: null,
        is_correct: isCorrect,
        points_awarded: pointsAwarded,
      });
    }

    const score = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
    const passed = score >= (exam.passing_score || 60);

    const attempt = await attemptRepository.create(
      { exam_id: examId, student_id: studentId, score, passed },
      gradedAnswers
    );

    notificationPublisher.publish({
      event: 'exam.attempt.submitted',
      examId: exam.id,
      courseId: exam.course_id,
      tutorId: exam.tutor_id,
      studentId,
      attemptId: attempt.id,
      score,
      passed,
      timestamp: new Date().toISOString(),
    });

    return this.getAttemptDetail(attempt.id);
  }

  async getStudentAttempts(studentId) {
    return await attemptRepository.findByStudent(studentId);
  }

  async getExamAttempts(examId) {
    const exam = await examRepository.findById(examId);
    if (!exam) throw new Error('NOT_FOUND');
    return await attemptRepository.findByExam(examId);
  }

  // Detalle de un intento: preguntas con la respuesta del estudiante y la
  // opción correcta revelada (para revisar tras finalizar).
  async getAttemptDetail(attemptId) {
    const attempt = await attemptRepository.findById(attemptId);
    if (!attempt) throw new Error('ATTEMPT_NOT_FOUND');

    const answers = await attemptRepository.findAnswers(attemptId);
    const questions = await questionRepository.findByExamId(attempt.exam_id);

    const detailedQuestions = questions.map((q) => {
      const ans = answers.find((a) => a.question_id === q.id) || null;
      return {
        id: q.id,
        question_text: q.question_text,
        question_type: q.question_type,
        points: q.points,
        order_index: q.order_index,
        options: q.options || [],
        student_answer: ans
          ? {
              selected_option_id: ans.selected_option_id,
              answer_text: ans.answer_text,
              is_correct: ans.is_correct,
              points_awarded: ans.points_awarded,
            }
          : null,
      };
    });

    return { ...attempt, questions: detailedQuestions };
  }
}

module.exports = new ExamService();
