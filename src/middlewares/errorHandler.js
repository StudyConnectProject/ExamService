const errorHandler = (err, req, res, next) => {
  console.error(err.stack);

  let statusCode = 500;
  let code = 'INTERNAL_ERROR';
  let message = err.message || 'Internal Server Error';

  if (
    err.message === 'NOT_FOUND' ||
    err.message === 'QUESTION_NOT_FOUND' ||
    err.message === 'ATTEMPT_NOT_FOUND'
  ) {
    statusCode = 404;
    code = err.message;
    message = 'Resource not found';
  } else if (
    err.message === 'INVALID_STATUS_DELETE' ||
    err.message === 'INVALID_STATUS_TRANSITION' ||
    err.message === 'MULTIPLE_CHOICE_MIN_OPTIONS' ||
    err.message === 'TRUE_FALSE_EXACT_OPTIONS' ||
    err.message === 'ONLY_ONE_CORRECT_OPTION' ||
    err.message === 'EXAM_NOT_DRAFT' ||
    err.message === 'EXAM_NOT_PUBLISHED'
  ) {
    statusCode = 400;
    code = err.message;
    message = 'Business rule violation';
  }

  res.status(statusCode).json({
    success: false,
    error: message,
    code,
    timestamp: new Date().toISOString()
  });
};

module.exports = errorHandler;
