const { pool } = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const { signToken } = require('../utils/jwt');
const { createAndSendOtp, verifyOtpCode } = require('../services/otpService');

function sanitizeUser(user) {
  return {
    id: user.id, name: user.name, email: user.email, phone: user.phone,
    role: user.role, email_verified: Boolean(user.email_verified),
    phone_verified: Boolean(user.phone_verified), created_at: user.created_at,
  };
}

function normalizeTarget(channel, value) {
  const raw = String(value || '').trim();
  if (channel === 'email') {
    const email = raw.toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new AppError('Enter a valid email address.', 400);
    return email;
  }
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (raw.startsWith('+') && digits.length >= 10 && digits.length <= 15) return `+${digits}`;
  throw new AppError('Enter a valid mobile number with country code (or a 10-digit Indian number).', 400);
}

async function findUser(channel, target) {
  if (channel === 'email') {
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ? LIMIT 1', [target]);
    return rows[0] || null;
  }
  const digits = target.replace(/\D/g, '');
  const local = digits.length > 10 ? digits.slice(-10) : digits;
  const [rows] = await pool.query('SELECT * FROM users WHERE phone = ? OR phone = ? LIMIT 1', [target, local]);
  return rows[0] || null;
}

async function requestOtp(req, res, next) {
  try {
    const channel = String(req.body.channel || '').toLowerCase();
    if (!['email', 'phone'].includes(channel)) throw new AppError('Choose email or mobile OTP.', 400);
    const target = normalizeTarget(channel, req.body.target);
    const name = String(req.body.name || '').trim();
    if (name && (name.length < 2 || name.length > 120)) throw new AppError('Name must be between 2 and 120 characters.', 400);
    const existing = await findUser(channel, target);
    if (existing && !existing.is_active) throw new AppError('This account is disabled. Please contact support.', 403);
    if (!existing && name.length < 2) throw new AppError('Enter your full name to create a new account.', 400);

    const otpInfo = await createAndSendOtp({
      userId: existing?.id || null,
      target,
      purpose: 'auth',
    });
    res.json({
      success: true,
      message: `A verification code has been sent to your ${channel}.`,
      channel, target, expiresInMinutes: otpInfo.expiresInMinutes,
      ...(otpInfo.devOtp ? { devOtp: otpInfo.devOtp } : {}),
    });
  } catch (err) { next(err); }
}

async function verifyLoginOtp(req, res, next) {
  let connection;
  try {
    const channel = String(req.body.channel || '').toLowerCase();
    if (!['email', 'phone'].includes(channel)) throw new AppError('Invalid verification method.', 400);
    const target = normalizeTarget(channel, req.body.target);
    const otp = String(req.body.otp || '').trim();
    if (!/^\d{6}$/.test(otp)) throw new AppError('Enter the 6-digit OTP.', 400);
    await verifyOtpCode({ target, purpose: 'auth', otp });

    let user = await findUser(channel, target);
    if (!user) {
      const name = String(req.body.name || '').trim();
      if (name.length < 2 || name.length > 120) throw new AppError('Your OTP is verified. Enter your name and request a new OTP to finish creating your account.', 400);
      connection = await pool.getConnection();
      await connection.beginTransaction();
      try {
        const email = channel === 'email' ? target : null;
        const phone = channel === 'phone' ? target : null;
        const [insert] = await connection.query(
          `INSERT INTO users (name, email, phone, password_hash, role, email_verified, phone_verified)
           VALUES (?, ?, ?, NULL, 'customer', ?, ?)`,
          [name, email, phone, channel === 'email', channel === 'phone']
        );
        await connection.query('INSERT IGNORE INTO carts (user_id) VALUES (?)', [insert.insertId]);
        const [rows] = await connection.query('SELECT * FROM users WHERE id = ?', [insert.insertId]);
        user = rows[0];
        await connection.commit();
      } catch (err) {
        await connection.rollback();
        if (err.code === 'ER_DUP_ENTRY') throw new AppError('An account already exists for this email or mobile number. Request a fresh OTP to sign in.', 409);
        throw err;
      } finally { connection.release(); connection = null; }
    } else {
      if (!user.is_active) throw new AppError('This account is disabled. Please contact support.', 403);
      const verifiedColumn = channel === 'email' ? 'email_verified' : 'phone_verified';
      await pool.query(`UPDATE users SET ${verifiedColumn} = TRUE WHERE id = ?`, [user.id]);
      const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [user.id]);
      user = rows[0];
    }

    const token = signToken({ id: user.id, role: user.role });
    res.json({ success: true, message: 'You are now signed in.', token, user: sanitizeUser(user) });
  } catch (err) { if (connection) { try { await connection.rollback(); } catch (_) {} connection.release(); } next(err); }
}

async function sendOtp(req, res, next) {
  try {
    const { target: rawTarget, purpose } = req.body;
    if (!['verify_email', 'verify_phone'].includes(purpose)) throw new AppError('Invalid verification purpose.', 400);
    const channel = purpose === 'verify_email' ? 'email' : 'phone';
    const target = normalizeTarget(channel, rawTarget);
    const user = await findUser(channel, target);
    if (!user || user.id !== req.user.id) throw new AppError('This contact does not belong to your account.', 404);
    const otpInfo = await createAndSendOtp({ userId: user.id, target, purpose });
    res.json({ success: true, message: `OTP sent to ${target}.`, otpInfo });
  } catch (err) { next(err); }
}

async function verifyOtp(req, res, next) {
  try {
    const { target: rawTarget, purpose, otp } = req.body;
    if (!['verify_email', 'verify_phone'].includes(purpose)) throw new AppError('Invalid verification purpose.', 400);
    const channel = purpose === 'verify_email' ? 'email' : 'phone';
    const target = normalizeTarget(channel, rawTarget);
    const user = await findUser(channel, target);
    if (!user || user.id !== req.user.id) throw new AppError('This contact does not belong to your account.', 404);
    await verifyOtpCode({ target, purpose, otp });
    const column = channel === 'email' ? 'email_verified' : 'phone_verified';
    await pool.query(`UPDATE users SET ${column} = TRUE WHERE id = ?`, [user.id]);
    res.json({ success: true, message: 'Verification successful.' });
  } catch (err) { next(err); }
}

async function getMe(req, res) { res.json({ success: true, user: sanitizeUser(req.user) }); }

async function updateProfile(req, res, next) {
  try {
    const { name, phone } = req.body;
    const cleanPhone = phone ? normalizeTarget('phone', phone) : null;
    if (cleanPhone && cleanPhone !== req.user.phone) {
      const [dup] = await pool.query('SELECT id FROM users WHERE phone IN (?, ?) AND id <> ? LIMIT 1', [cleanPhone, cleanPhone.slice(-10), req.user.id]);
      if (dup.length) return next(new AppError('This mobile number is already used by another account.', 409));
      await pool.query('UPDATE users SET name = ?, phone = ?, phone_verified = FALSE WHERE id = ?', [name.trim(), cleanPhone, req.user.id]);
    } else {
      await pool.query('UPDATE users SET name = ? WHERE id = ?', [name.trim(), req.user.id]);
    }
    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    res.json({ success: true, message: 'Profile updated.', user: sanitizeUser(rows[0]) });
  } catch (err) { next(err); }
}

module.exports = { requestOtp, verifyLoginOtp, sendOtp, verifyOtp, getMe, updateProfile };
