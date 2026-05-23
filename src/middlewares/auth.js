const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'mySecretKeyForJWTTokenGenerationAndValidationPurposeOnly12345';

const auth = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader) {
    return res.status(401).json({
      success: false,
      error: 'Missing Authorization header',
      code: 'UNAUTHORIZED',
      timestamp: new Date().toISOString()
    });
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({
      success: false,
      error: 'Invalid token format',
      code: 'UNAUTHORIZED',
      timestamp: new Date().toISOString()
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      error: 'Invalid or expired token',
      code: 'UNAUTHORIZED',
      timestamp: new Date().toISOString()
    });
  }
};

module.exports = auth;
