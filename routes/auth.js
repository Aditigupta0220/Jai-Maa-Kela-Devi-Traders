const express = require('express');
const rateLimit = require('express-rate-limit');
const isGuest = require('../middleware/isGuest');
const {
  getSignup,
  postSignup,
  getVerifyOtp,
  postVerifyOtp,
  postResendOtp,
  getLogin,
  postLogin,
  logout,
} = require('../controllers/authController');
const { signupValidator, loginValidator, otpValidator } = require('../middleware/validators');

// Rate limiter for login/signup: 10 requests per 15 minutes per IP
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many attempts, please try again later.',
});

// Separate rate limiter for OTP verify/resend: 20 requests per 15 minutes per IP
const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many OTP attempts, please try again later.',
});

const router = express.Router();

// Signup routes (guest only)
router.get('/signup', isGuest, getSignup);
router.post('/signup', isGuest, limiter, signupValidator, postSignup);

// OTP verification routes (guest only)
router.get('/verify-otp', isGuest, getVerifyOtp);
router.post('/verify-otp', isGuest, otpLimiter, otpValidator, postVerifyOtp);
router.post('/resend-otp', isGuest, otpLimiter, postResendOtp);

// Login routes (guest only)
router.get('/login', isGuest, getLogin);
router.post('/login', isGuest, limiter, loginValidator, postLogin);

// Logout route
router.get('/logout', logout);

module.exports = router;
