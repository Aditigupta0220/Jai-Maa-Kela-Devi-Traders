const { body } = require('express-validator');
const Product = require('../models/Product');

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

// Validation chain for 6-digit OTP verification
exports.otpValidator = [
  body('otp')
    .trim()
    .matches(/^\d{6}$/).withMessage('Please enter a valid 6-digit OTP'),
];

// Validation chain for role selection
exports.chooseRoleValidator = [
  body('role')
    .trim()
    .isIn(['buyer', 'seller']).withMessage('Please select a valid role'),
];

// Validation chain for seller product create/edit
exports.productValidator = [
  body('name')
    .trim()
    .notEmpty().withMessage('Product name is required'),
  body('description')
    .optional({ values: 'falsy' })
    .trim(),
  body('category')
    .trim()
    .isIn(Product.CATEGORIES).withMessage('Please select a valid category'),
  body('price')
    .trim()
    .isFloat({ min: 0 }).withMessage('Price must be 0 or greater'),
  body('unit')
    .trim()
    .isIn(Product.UNITS).withMessage('Please select a valid unit'),
  body('stock')
    .trim()
    .isInt({ min: 0 }).withMessage('Stock must be a whole number 0 or greater'),
];

