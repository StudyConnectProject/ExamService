const express = require('express');
const { body } = require('express-validator');
const examController = require('../controllers/examController');
const questionController = require('../controllers/questionController');
const auth = require('../middlewares/auth');
const validate = require('../middlewares/validate');

const router = express.Router();

router.use(auth);

// Exams
router.post('/',
  [
    body('title').notEmpty().withMessage('Title is required'),
    body('course_id').isUUID().withMessage('course_id must be a valid UUID'),
    body('tutor_id').isUUID().withMessage('tutor_id must be a valid UUID'),
  ],
  validate,
  examController.create
);

router.get('/', examController.getAll);

router.get('/:id', examController.getById);

router.put('/:id', examController.update);

router.delete('/:id', examController.delete);

router.patch('/:id/status',
  [
    body('status').isIn(['draft', 'published', 'closed']).withMessage('Invalid status')
  ],
  validate,
  examController.updateStatus
);

// Questions
router.post('/:id/questions',
  [
    body('question_text').notEmpty().withMessage('Question text is required'),
    body('question_type').isIn(['multiple_choice', 'true_false', 'open']).withMessage('Invalid question type'),
    body('order_index').isInt().withMessage('Order index must be an integer')
  ],
  validate,
  questionController.addQuestion
);

router.put('/:id/questions/:qId', questionController.updateQuestion);

router.delete('/:id/questions/:qId', questionController.deleteQuestion);

module.exports = router;
