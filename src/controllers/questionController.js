const examService = require('../services/examService');

class QuestionController {
  async addQuestion(req, res, next) {
    try {
      const { id: examId } = req.params;
      const { question_text, question_type, points, order_index, options } = req.body;
      
      const questionData = { question_text, question_type, points, order_index };
      
      const question = await examService.addQuestion(examId, questionData, options);
      
      res.status(201).json({
        success: true,
        data: question,
        message: 'Question added successfully',
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      next(err);
    }
  }

  async updateQuestion(req, res, next) {
    try {
      const { id: examId, qId: questionId } = req.params;
      const { question_text, question_type, points, order_index, options } = req.body;
      
      const questionData = {};
      if (question_text !== undefined) questionData.question_text = question_text;
      if (question_type !== undefined) questionData.question_type = question_type;
      if (points !== undefined) questionData.points = points;
      if (order_index !== undefined) questionData.order_index = order_index;

      const updatedQuestion = await examService.updateQuestion(examId, questionId, questionData, options);
      
      res.status(200).json({
        success: true,
        data: updatedQuestion,
        message: 'Question updated successfully',
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      next(err);
    }
  }

  async deleteQuestion(req, res, next) {
    try {
      const { id: examId, qId: questionId } = req.params;
      
      const deletedQuestion = await examService.deleteQuestion(examId, questionId);
      
      res.status(200).json({
        success: true,
        data: deletedQuestion,
        message: 'Question deleted successfully',
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new QuestionController();
