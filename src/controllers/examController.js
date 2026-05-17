const examService = require('../services/examService');

class ExamController {
  async create(req, res, next) {
    try {
      const exam = await examService.createExam(req.body);
      res.status(201).json({
        success: true,
        data: exam,
        message: 'Exam created successfully',
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      next(err);
    }
  }

  async getAll(req, res, next) {
    try {
      const { course_id, status, tutor_id } = req.query;
      const exams = await examService.getExams({ course_id, status, tutor_id });
      res.status(200).json({
        success: true,
        data: exams,
        message: 'Exams retrieved successfully',
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      next(err);
    }
  }

  async getById(req, res, next) {
    try {
      const exam = await examService.getExamById(req.params.id);
      if (!exam) throw new Error('NOT_FOUND');
      
      res.status(200).json({
        success: true,
        data: exam,
        message: 'Exam retrieved successfully',
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      next(err);
    }
  }

  async getForTaking(req, res, next) {
    try {
      const exam = await examService.getExamForTaking(req.params.id);
      res.status(200).json({
        success: true,
        data: exam,
        message: 'Exam retrieved for taking',
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      next(err);
    }
  }

  async update(req, res, next) {
    try {
      const exam = await examService.updateExam(req.params.id, req.body);
      res.status(200).json({
        success: true,
        data: exam,
        message: 'Exam updated successfully',
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      next(err);
    }
  }

  async delete(req, res, next) {
    try {
      const exam = await examService.deleteExam(req.params.id);
      res.status(200).json({
        success: true,
        data: exam,
        message: 'Exam deleted successfully',
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      next(err);
    }
  }

  async updateStatus(req, res, next) {
    try {
      const exam = await examService.changeExamStatus(req.params.id, req.body.status);
      res.status(200).json({
        success: true,
        data: exam,
        message: 'Exam status updated successfully',
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new ExamController();
