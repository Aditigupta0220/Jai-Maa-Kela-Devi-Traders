const User = require('../models/User');
const { validationResult } = require('express-validator');

// GET /signup
exports.getSignup = (req, res) => {
  res.render('auth/signup', { old: {} });
};

// POST /signup
exports.postSignup = async (req, res) => {
  const errors = validationResult(req);
  const { name, email, role } = req.body;
  const old = { name, email, role };
  if (!errors.isEmpty()) {
    const msgs = errors.array().map(e => e.msg);
    return res.status(422).render('auth/signup', { error_msg: msgs, old });
  }
  try {
    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(422).render('auth/signup', { error_msg: ['An account with this email already exists'], old });
    }
    const user = new User({ name, email, password: req.body.password, role });
    await user.save();
    req.flash('success', 'Account created. Please log in.');
    return res.redirect('/login');
  } catch (err) {
    if (err.code === 11000) {
      return res.status(422).render('auth/signup', { error_msg: ['An account with this email already exists'], old });
    }
    console.error(err);
    req.flash('error', 'Something went wrong. Please try again.');
    return res.redirect('/signup');
  }
};

// GET /login
exports.getLogin = (req, res) => {
  res.render('auth/login', { old: {} });
};

// POST /login
exports.postLogin = async (req, res) => {
  const errors = validationResult(req);
  const { email } = req.body;
  const old = { email };
  if (!errors.isEmpty()) {
    const msgs = errors.array().map(e => e.msg);
    return res.status(422).render('auth/login', { error_msg: msgs, old });
  }
  try {
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(422).render('auth/login', { error_msg: ['Invalid email or password'], old });
    }
    const match = await user.comparePassword(req.body.password);
    if (!match) {
      return res.status(422).render('auth/login', { error_msg: ['Invalid email or password'], old });
    }
    // Regenerate session to prevent fixation
    req.session.regenerate(err => {
      if (err) {
        console.error(err);
        req.flash('error', 'Session error. Please try again.');
        return res.redirect('/login');
      }
      req.session.user = {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      };
      // Save session then redirect
      req.session.save(saveErr => {
        if (saveErr) {
          console.error(saveErr);
          req.flash('error', 'Session save error.');
          return res.redirect('/login');
        }
        // TODO: redirect sellers to /seller/dashboard once it exists
        return res.redirect('/');
      });
    });
  } catch (err) {
    console.error(err);
    req.flash('error', 'Something went wrong.');
    return res.redirect('/login');
  }
};

// GET /logout
exports.logout = (req, res) => {
  req.session.regenerate(err => {
    if (err) {
      console.error(err);
      return res.redirect('/login');
    }
    req.flash('success', 'You have been logged out');
    return res.redirect('/login');
  });
};

