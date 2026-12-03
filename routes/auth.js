const express = require('express');
const rateLimit = require('express-rate-limit');
const isGuest = require('../middleware/isGuest');
const { getSignup, postSignup, getLogin, postLogin, logout } = require('../controllers/authController');
const { signupValidator, loginValidator } = require('../middleware/validators');

// Rate limiter: 10 requests per 15 minutes per IP
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many attempts, please try again later.',
});

const router = express.Router();

// Signup routes (guest only)
router.get('/signup', isGuest, getSignup);
router.post('/signup', limiter, signupValidator, postSignup);

// Login routes (guest only)
router.get('/login', isGuest, getLogin);
router.post('/login', limiter, loginValidator, postLogin);

// Logout route
router.get('/logout', logout);

module.exports = router;
