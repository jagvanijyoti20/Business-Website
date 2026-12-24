// Central error handler so the server always sends clean JSON errors
// instead of crashing or leaking internal details.

class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
  }
}

function notFoundHandler(req, res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500;
  const isDev = process.env.NODE_ENV !== 'production';

  if (statusCode >= 500) {
    console.error('[ERROR]', err.message);
  }

  res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 && !isDev ? 'Something went wrong on the server.' : err.message,
    ...(isDev && statusCode >= 500 ? { stack: err.stack } : {}),
  });
}

module.exports = { AppError, notFoundHandler, errorHandler };
