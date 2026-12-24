const { pool } = require('../config/db');
const { verifyToken } = require('../utils/jwt');
const { AppError } = require('./errorHandler');

function extractToken(req) {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

async function loadUserById(userId) {
  const [rows] = await pool.query(
    `SELECT id, name, email, phone, role, email_verified, phone_verified, is_active, created_at
     FROM users WHERE id = ? LIMIT 1`,
    [userId]
  );
  return rows[0] || null;
}

async function requireAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return next(new AppError('Please sign in to continue.', 401));
    }

    const decoded = verifyToken(token);
    const user = await loadUserById(decoded.id);
    if (!user || !user.is_active) {
      return next(new AppError('Account not found or disabled.', 401));
    }

    req.user = user;
    next();
  } catch (err) {
    return next(new AppError('Invalid or expired session. Please sign in again.', 401));
  }
}

async function optionalAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const decoded = verifyToken(token);
    const user = await loadUserById(decoded.id);
    if (user && user.is_active) req.user = user;
  } catch (_err) {
    // Ignore invalid optional tokens
  }
  next();
}

function requireAdmin(req, _res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return next(new AppError('Admin access required.', 403));
  }
  next();
}

module.exports = { requireAuth, optionalAuth, requireAdmin };
