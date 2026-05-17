const examService = require('../services/examService');

class AttemptController {
  // Estudiante envía sus respuestas; se califica y se guarda el intento.
  async submit(req, res, next) {
    try {
      const { id: examId } = req.params;
      const { student_id, answers } = req.body;

      const attempt = await examService.submitAttempt(examId, student_id, answers);

      res.status(201).json({
        success: true,
        data: attempt,
        message: 'Attempt submitted and graded successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  }

  // Historial de intentos de un estudiante (todas las notas).
  async getStudentAttempts(req, res, next) {
    try {
      const attempts = await examService.getStudentAttempts(req.params.studentId);
      res.status(200).json({
        success: true,
        data: attempts,
        message: 'Student attempts retrieved successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  }

  // Intentos sobre un examen (vista del tutor).
  async getExamAttempts(req, res, next) {
    try {
      const attempts = await examService.getExamAttempts(req.params.id);
      res.status(200).json({
        success: true,
        data: attempts,
        message: 'Exam attempts retrieved successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  }

  // Detalle de un intento: preguntas, respuestas del estudiante y correctas.
  async getAttemptDetail(req, res, next) {
    try {
      const attempt = await examService.getAttemptDetail(req.params.attemptId);
      res.status(200).json({
        success: true,
        data: attempt,
        message: 'Attempt detail retrieved successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new AttemptController();
