const express = require('express');
const rateLimit = require('express-rate-limit');
const isGuest = require('../middleware/isGuest');
const isAuth = require('../middleware/isAuth');
const {
  getSignup,
  postSignup,
  getVerifyOtp,
  postVerifyOtp,
  postResendOtp,
  getLogin,
  postLogin,
  googleAuth,
  googleCallback,
  getChooseRole,
  postChooseRole,
  logout,
} = require('../controllers/authController');
const {
  signupValidator,
  loginValidator,
  otpValidator,
  chooseRoleValidator,
} = require('../middleware/validators');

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

// Separate rate limiter for Google callback and choose-role: 20 requests per 15 minutes per IP
const googleFlowLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many requests, please try again later.',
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

// Google OAuth routes (guest only)
router.get('/auth/google', isGuest, googleAuth);
router.get('/auth/google/callback', isGuest, googleFlowLimiter, googleCallback);

// Role selection routes (authenticated only)
router.get('/choose-role', isAuth, getChooseRole);
router.post('/choose-role', isAuth, googleFlowLimiter, chooseRoleValidator, postChooseRole);

// Logout route
router.get('/logout', logout);

module.exports = router;
