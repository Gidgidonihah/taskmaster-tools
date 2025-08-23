/**
 * Error handling utilities and middleware
 */

// Custom error class for application errors
class AppError extends Error {
  constructor(statusCode, message, isOperational = true, stack = '') {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    
    if (stack) {
      this.stack = stack;
    } else {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

// Common error types
class ValidationError extends AppError {
  constructor(message, errors = null) {
    super(400, message);
    this.errors = errors;
    this.name = 'ValidationError';
  }
}

class AuthenticationError extends AppError {
  constructor(message = 'Authentication failed') {
    super(401, message);
    this.name = 'AuthenticationError';
  }
}

class AuthorizationError extends AppError {
  constructor(message = 'Access denied') {
    super(403, message);
    this.name = 'AuthorizationError';
  }
}

class NotFoundError extends AppError {
  constructor(resource = 'Resource') {
    super(404, `${resource} not found`);
    this.name = 'NotFoundError';
  }
}

class ConflictError extends AppError {
  constructor(message = 'Resource conflict') {
    super(409, message);
    this.name = 'ConflictError';
  }
}

class RateLimitError extends AppError {
  constructor(message = 'Too many requests') {
    super(429, message);
    this.name = 'RateLimitError';
  }
}

class DatabaseError extends AppError {
  constructor(message = 'Database operation failed', originalError = null) {
    super(500, message, false);
    this.name = 'DatabaseError';
    this.originalError = originalError;
  }
}

// Async error handler wrapper for route handlers
const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// Error logger middleware
const errorLogger = (err, req, res, next) => {
  // Log error details
  console.error('Error occurred:', {
    timestamp: new Date().toISOString(),
    method: req.method,
    url: req.url,
    ip: req.ip,
    error: {
      name: err.name,
      message: err.message,
      statusCode: err.statusCode,
      isOperational: err.isOperational,
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    }
  });

  // Log request body for debugging (exclude sensitive data)
  if (process.env.NODE_ENV === 'development' && req.body) {
    const sanitizedBody = { ...req.body };
    if (sanitizedBody.password) sanitizedBody.password = '[REDACTED]';
    if (sanitizedBody.token) sanitizedBody.token = '[REDACTED]';
    console.error('Request body:', sanitizedBody);
  }

  next(err);
};

// Error response formatter
const errorFormatter = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;

  // Mongoose bad ObjectId
  if (err.name === 'CastError') {
    const message = 'Invalid ID format';
    error = new ValidationError(message);
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    const message = `Duplicate value for field: ${field}`;
    error = new ConflictError(message);
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map(e => e.message);
    const message = 'Validation failed';
    error = new ValidationError(message, errors);
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    const message = 'Invalid token';
    error = new AuthenticationError(message);
  }

  if (err.name === 'TokenExpiredError') {
    const message = 'Token expired';
    error = new AuthenticationError(message);
  }

  // Multer errors
  if (err.name === 'MulterError') {
    let message = 'File upload error';
    
    switch (err.code) {
      case 'LIMIT_FILE_SIZE':
        message = 'File too large';
        break;
      case 'LIMIT_FILE_COUNT':
        message = 'Too many files';
        break;
      case 'LIMIT_UNEXPECTED_FILE':
        message = 'Unexpected file field';
        break;
      default:
        message = err.message;
    }
    
    error = new ValidationError(message);
  }

  // SQLite errors
  if (err.code === 'SQLITE_CONSTRAINT') {
    const message = 'Database constraint violation';
    error = new ConflictError(message);
  }

  if (err.code === 'SQLITE_ERROR') {
    const message = 'Database operation failed';
    error = new DatabaseError(message, err);
  }

  next(error);
};

// Final error handler middleware
const errorHandler = (err, req, res, next) => {
  const { statusCode = 500, message, isOperational = true } = err;
  
  // Prepare error response
  const errorResponse = {
    success: false,
    error: {
      message,
      statusCode
    }
  };

  // Add additional information in development
  if (process.env.NODE_ENV === 'development') {
    errorResponse.error.name = err.name;
    errorResponse.error.stack = err.stack;
    
    if (err.errors) {
      errorResponse.error.errors = err.errors;
    }
    
    if (err.originalError) {
      errorResponse.error.originalError = {
        message: err.originalError.message,
        code: err.originalError.code
      };
    }
  }

  // Send error response
  res.status(statusCode).json(errorResponse);

  // If error is not operational, we might want to shut down the server
  if (!isOperational) {
    console.error('FATAL ERROR: Non-operational error occurred', err);
    
    // In production, you might want to:
    // 1. Send alert to monitoring service
    // 2. Gracefully shut down the server
    // 3. Let process manager restart the server
    
    if (process.env.NODE_ENV === 'production') {
      // Give some time for response to be sent
      setTimeout(() => {
        process.exit(1);
      }, 1000);
    }
  }
};

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('UNCAUGHT EXCEPTION! 💥 Shutting down...');
  console.error(err.name, err.message);
  console.error('Stack:', err.stack);
  
  // Exit immediately
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error('UNHANDLED REJECTION! 💥 Shutting down...');
  console.error(err);
  
  // Close server and exit
  if (global.server) {
    global.server.close(() => {
      process.exit(1);
    });
  } else {
    process.exit(1);
  }
});

// Validation helper functions
const validateRequired = (fields, data) => {
  const missing = [];
  
  fields.forEach(field => {
    if (!data[field]) {
      missing.push(field);
    }
  });
  
  if (missing.length > 0) {
    throw new ValidationError(
      `Missing required fields: ${missing.join(', ')}`,
      missing.map(field => `${field} is required`)
    );
  }
};

const validateGameId = (gameId) => {
  // UUID v4 format validation
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  
  if (!gameId || !uuidRegex.test(gameId)) {
    throw new ValidationError('Invalid game ID format');
  }
};

const validatePlayerId = (playerId) => {
  const id = parseInt(playerId);
  
  if (isNaN(id) || id <= 0) {
    throw new ValidationError('Invalid player ID');
  }
  
  return id;
};

const validateTaskId = (taskId) => {
  const id = parseInt(taskId);
  
  if (isNaN(id) || id <= 0) {
    throw new ValidationError('Invalid task ID');
  }
  
  return id;
};

const validateScore = (score) => {
  const scoreValue = parseInt(score);
  
  if (isNaN(scoreValue) || scoreValue < -10 || scoreValue > 10) {
    throw new ValidationError('Score must be between -10 and 10');
  }
  
  return scoreValue;
};

const validateMaxLength = (field, value, maxLength) => {
  if (value && value.length > maxLength) {
    throw new ValidationError(`${field} must not exceed ${maxLength} characters`);
  }
};

module.exports = {
  // Error classes
  AppError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ConflictError,
  RateLimitError,
  DatabaseError,
  
  // Middleware
  asyncHandler,
  errorLogger,
  errorFormatter,
  errorHandler,
  
  // Validation helpers
  validateRequired,
  validateGameId,
  validatePlayerId,
  validateTaskId,
  validateScore,
  validateMaxLength
};
