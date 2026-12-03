const { body } = require('express-validator');

// Validation chain for signup
exports.signupValidator = [
  body('name')
    .trim()
    .notEmpty().withMessage('Name is required'),
  body('email')
    .trim()
    .normalizeEmail()
    .isEmail().withMessage('Valid email required'),
  body('password')
    .trim()
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('confirmPassword')
    .trim()
    .custom((value, { req }) => value === req.body.password)
    .withMessage('Passwords must match'),
  body('role')
    .trim()
    .isIn(['buyer', 'seller']).withMessage('Invalid role'),
];

// Validation chain for login
exports.loginValidator = [
  body('email')
    .trim()
    .normalizeEmail()
    .isEmail().withMessage('Valid email required'),
  body('password')
    .trim()
    .notEmpty().withMessage('Password is required'),
];

