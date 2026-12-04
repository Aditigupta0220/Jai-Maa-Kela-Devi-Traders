const crypto = require('crypto');
const User = require('../models/User');
const { validationResult } = require('express-validator');
const passport = require('../config/passport');
const { createAndSendOtp, verifyOtp, canResendOtp } = require('../services/otpService');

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
      if (!existing.isVerified) {
        req.flash('error', 'This email is registered but not verified. Please log in to receive a new OTP.');
        return res.redirect('/login');
      }
      return res.status(422).render('auth/signup', { error_msg: ['An account with this email already exists'], old });
    }

    const user = new User({ name, email, password: req.body.password, role });
    await user.save();

    req.session.pendingEmail = user.email;
    try {
      await createAndSendOtp(user.email);
      req.flash('success', 'Account created. Please enter the 6-digit OTP sent to your email.');
    } catch (emailErr) {
      console.error('OTP email failed:', emailErr.code, emailErr.message);
      req.flash('error', 'Account created, but we could not send the verification email. Please use Resend OTP.');
    }

    return req.session.save(saveErr => {
      if (saveErr) console.error(saveErr);
      return res.redirect('/verify-otp');
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(422).render('auth/signup', { error_msg: ['An account with this email already exists'], old });
    }
    console.error(err);
    req.flash('error', 'Something went wrong. Please try again.');
    return res.redirect('/signup');
  }
};

// GET /verify-otp
exports.getVerifyOtp = (req, res) => {
  if (!req.session.pendingEmail) {
    return res.redirect('/signup');
  }
  return res.render('auth/verify-otp', { email: req.session.pendingEmail });
};

// POST /verify-otp
exports.postVerifyOtp = async (req, res) => {
  const email = req.session.pendingEmail;
  if (!email) {
    return res.redirect('/signup');
  }

  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const msgs = errors.array().map(e => e.msg);
    return res.status(422).render('auth/verify-otp', { error_msg: msgs, email });
  }

  try {
    const result = await verifyOtp(email, req.body.otp);
    if (result.status !== 'success') {
      return res.status(422).render('auth/verify-otp', { error_msg: [result.message], email });
    }

    await User.updateOne({ email }, { isVerified: true });
    delete req.session.pendingEmail;
    req.flash('success', 'Email verified successfully. Please log in.');

    return req.session.save(saveErr => {
      if (saveErr) console.error(saveErr);
      return res.redirect('/login');
    });
  } catch (err) {
    console.error(err);
    req.flash('error', 'Something went wrong while verifying your OTP. Please try again.');
    return res.redirect('/verify-otp');
  }
};

// POST /resend-otp
exports.postResendOtp = async (req, res) => {
  const email = req.session.pendingEmail;
  if (!email) {
    return res.redirect('/signup');
  }

  try {
    const cooldown = await canResendOtp(email);
    if (!cooldown.allowed) {
      req.flash('error', `Please wait ${cooldown.waitSeconds} seconds before requesting a new OTP.`);
      return res.redirect('/verify-otp');
    }

    await createAndSendOtp(email);
    req.flash('success', 'A new OTP has been sent to your email.');
    return res.redirect('/verify-otp');
  } catch (err) {
    console.error('OTP email failed:', err.code, err.message);
    req.flash('error', 'Could not send verification email. Please try again later.');
    return res.redirect('/verify-otp');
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

    // Block login until email is verified
    if (!user.isVerified) {
      req.session.pendingEmail = user.email;
      const cooldown = await canResendOtp(user.email);
      if (cooldown.allowed) {
        try {
          await createAndSendOtp(user.email);
          req.flash('error', 'Your email is not verified. We sent a new OTP to your email.');
        } catch (emailErr) {
          console.error('OTP email failed:', emailErr.code, emailErr.message);
          req.flash('error', 'Your email is not verified, and we could not send the OTP email. Please use Resend OTP.');
        }
      } else {
        req.flash('error', 'Please use the OTP already sent to your email, or wait a minute to resend.');
      }

      return req.session.save(saveErr => {
        if (saveErr) console.error(saveErr);
        return res.redirect('/verify-otp');
      });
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
        roleSelected: user.roleSelected,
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

// GET /auth/google
exports.googleAuth = (req, res, next) => {
  const state = crypto.randomBytes(16).toString('hex');
  req.session.oauthState = state;
  req.session.save(saveErr => {
    if (saveErr) {
      console.error('Failed to save OAuth state:', saveErr);
      req.flash('error', 'Google sign-in failed');
      return res.redirect('/login');
    }
    return passport.authenticate('google', {
      scope: ['profile', 'email'],
      state,
      session: false,
    })(req, res, next);
  });
};

// GET /auth/google/callback
exports.googleCallback = (req, res, next) => {
  const returnedState = typeof req.query.state === 'string' ? req.query.state : '';
  const savedState = typeof req.session.oauthState === 'string' ? req.session.oauthState : '';
  delete req.session.oauthState;

  const returnedBuf = Buffer.from(returnedState);
  const savedBuf = Buffer.from(savedState);
  const isStateValid =
    savedState.length > 0 &&
    returnedBuf.length === savedBuf.length &&
    crypto.timingSafeEqual(returnedBuf, savedBuf);

  if (!isStateValid) {
    req.flash('error', 'Google sign-in failed');
    return req.session.save(() => res.redirect('/login'));
  }

  return passport.authenticate('google', { session: false }, (err, user) => {
    if (err || !user) {
      if (err) console.error('Google sign-in failed:', err);
      req.flash('error', 'Google sign-in failed');
      return req.session.save(() => res.redirect('/login'));
    }

    return req.session.regenerate(regenErr => {
      if (regenErr) {
        console.error(regenErr);
        req.flash('error', 'Google sign-in failed');
        return res.redirect('/login');
      }

      req.session.user = {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        roleSelected: user.roleSelected,
      };

      return req.session.save(saveErr => {
        if (saveErr) {
          console.error(saveErr);
          req.flash('error', 'Google sign-in failed');
          return res.redirect('/login');
        }
        if (user.roleSelected === false) {
          return res.redirect('/choose-role');
        }
        // TODO: redirect sellers to /seller/dashboard once it exists
        return res.redirect('/');
      });
    });
  })(req, res, next);
};

// GET /choose-role
exports.getChooseRole = (req, res) => {
  if (req.session.user.roleSelected !== false) {
    return res.redirect('/');
  }
  return res.render('auth/choose-role');
};

// POST /choose-role
exports.postChooseRole = async (req, res) => {
  if (req.session.user.roleSelected !== false) {
    return res.redirect('/');
  }

  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const msgs = errors.array().map(e => e.msg);
    return res.status(422).render('auth/choose-role', { error_msg: msgs });
  }

  try {
    const { role } = req.body;
    await User.updateOne({ _id: req.session.user.id }, { role, roleSelected: true });

    req.session.user.role = role;
    req.session.user.roleSelected = true;
    req.flash('success', 'Your account role has been saved.');

    return req.session.save(saveErr => {
      if (saveErr) console.error(saveErr);
      // TODO: redirect sellers to /seller/dashboard once it exists
      return res.redirect('/');
    });
  } catch (err) {
    console.error(err);
    req.flash('error', 'Could not update role. Please try again.');
    return res.redirect('/choose-role');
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
