const express = require('express');
const { body } = require('express-validator');
const rateLimit = require('express-rate-limit');
const { requireAuth } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');
const auth = require('../controllers/authController');
const router = express.Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 15, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many authentication attempts. Please wait and try again.' },
});

router.post('/request-otp', authLimiter, [
  body('channel').isIn(['email', 'phone']).withMessage('Choose email or phone.'),
  body('target').trim().notEmpty().withMessage('Enter your email or mobile number.'),
  body('name').optional({ checkFalsy: true }).trim().isLength({ min: 2, max: 120 }).withMessage('Enter a valid name.'),
], handleValidation, auth.requestOtp);

router.post('/verify-login-otp', authLimiter, [
  body('channel').isIn(['email', 'phone']),
  body('target').trim().notEmpty(),
  body('otp').isLength({ min: 6, max: 6 }).isNumeric().withMessage('OTP must be 6 digits.'),
  body('name').optional({ checkFalsy: true }).trim().isLength({ min: 2, max: 120 }),
], handleValidation, auth.verifyLoginOtp);

router.post('/send-otp', requireAuth, authLimiter, [
  body('target').trim().notEmpty(),
  body('purpose').isIn(['verify_email', 'verify_phone']),
], handleValidation, auth.sendOtp);
router.post('/verify-otp', requireAuth, authLimiter, [
  body('target').trim().notEmpty(),
  body('purpose').isIn(['verify_email', 'verify_phone']),
  body('otp').isLength({ min: 6, max: 6 }).isNumeric(),
], handleValidation, auth.verifyOtp);

router.get('/me', requireAuth, auth.getMe);
router.put('/profile', requireAuth, [
  body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Name must be at least 2 characters.'),
  body('phone').optional({ checkFalsy: true }).matches(/^[0-9+\-\s]{10,16}$/).withMessage('Enter a valid mobile number.'),
], handleValidation, auth.updateProfile);

module.exports = router;
