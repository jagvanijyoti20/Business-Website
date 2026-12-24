const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { AppError } = require('../middleware/errorHandler');
const { sendEmail, sendSms, wrapEmailHtml } = require('./notificationService');

const OTP_MINUTES = () => Number(process.env.OTP_EXPIRES_MINUTES || 10);

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

async function createAndSendOtp({ userId = null, target, purpose }) {
  const otp = generateSixDigitOtp();
  const otpHash = await bcrypt.hash(otp, 10);
  const expiresAt = new Date(Date.now() + OTP_MINUTES() * 60 * 1000);

  // Invalidate previous unconsumed OTPs for the same target & purpose
  await pool.query(
    `UPDATE otp_verifications SET consumed = TRUE
     WHERE target = ? AND purpose = ? AND consumed = FALSE`,
    [target, purpose]
  );

  await pool.query(
    `INSERT INTO otp_verifications (user_id, target, purpose, otp_hash, expires_at)
     VALUES (?, ?, ?, ?, ?)`,
    [userId, target, purpose, otpHash, expiresAt]
  );

  const purposeLabel =
    purpose === 'reset_password'
      ? 'reset your password'
      : purpose === 'verify_phone'
      ? 'verify your mobile number'
      : purpose === 'auth'
      ? 'sign in to your ShopSphere account'
      : 'verify your email address';

  const isEmail = target.includes('@');
  let delivery;
  if (isEmail) {
    delivery = await sendEmail({
      userId,
      to: target,
      subject: `ShopSphere OTP Code: ${otp}`,
      text: `Your OTP to ${purposeLabel} is ${otp}. It expires in ${OTP_MINUTES()} minutes. Never share this code with anyone.`,
      html: wrapEmailHtml(
        'Your Verification Code',
        `<p>Use the OTP below to ${purposeLabel}:</p>
         <div style="font-size:32px;font-weight:800;letter-spacing:8px;color:#e11d48;background:#fff1f2;padding:16px;text-align:center;border-radius:10px;margin:16px 0;">${otp}</div>
         <p style="font-size:13px;color:#64748b;">Valid for ${OTP_MINUTES()} minutes. Never share this code with anyone.</p>`
      ),
    });
  } else {
    delivery = await sendSms({
      userId,
      phone: target,
      message: `ShopSphere OTP: ${otp} to ${purposeLabel}. Valid for ${OTP_MINUTES()} mins.`,
    });
  }

  if (delivery.status === 'failed') {
    throw new AppError(
      `Could not send ${isEmail ? 'email' : 'SMS'} OTP: ${delivery.error || 'Check your provider settings in backend/.env.'}`,
      502
    );
  }

  return {
    expiresInMinutes: OTP_MINUTES(),
    deliveryStatus: delivery.status,
    // Show devOtp ONLY when real Email/SMS keys are not configured yet (logged_dev)
    ...(delivery.status === 'logged_dev' && process.env.NODE_ENV !== 'production' ? { devOtp: otp } : {}),
  };
}

async function verifyOtpCode({ target, purpose, otp }) {
  const [rows] = await pool.query(
    `SELECT * FROM otp_verifications
     WHERE target = ? AND purpose = ? AND consumed = FALSE
     ORDER BY created_at DESC LIMIT 1`,
    [target, purpose]
  );

  const record = rows[0];
  if (!record) {
    throw new AppError('No active OTP found. Please request a new code.', 400);
  }
  if (new Date(record.expires_at) < new Date()) {
    await pool.query('UPDATE otp_verifications SET consumed = TRUE WHERE id = ?', [record.id]);
    throw new AppError('OTP has expired. Please request a new code.', 400);
  }
  if (record.attempts >= 5) {
    await pool.query('UPDATE otp_verifications SET consumed = TRUE WHERE id = ?', [record.id]);
    throw new AppError('Too many wrong attempts. Please request a new OTP.', 429);
  }

  const matched = await bcrypt.compare(String(otp), record.otp_hash);
  if (!matched) {
    await pool.query('UPDATE otp_verifications SET attempts = attempts + 1 WHERE id = ?', [record.id]);
    throw new AppError('Incorrect OTP code. Please try again.', 400);
  }

  await pool.query('UPDATE otp_verifications SET consumed = TRUE WHERE id = ?', [record.id]);
  return record;
}

module.exports = { createAndSendOtp, verifyOtpCode };
