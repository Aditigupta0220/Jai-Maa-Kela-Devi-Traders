const express = require('express');
const path = require('path');
const helmet = require('helmet');
const morgan = require('morgan');
const methodOverride = require('method-override');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const flash = require('connect-flash');
const passport = require('./config/passport');
const requireRoleSelected = require('./middleware/requireRoleSelected');
const indexRouter = require('./routes/index');
const productRouter = require('./routes/product');
const sellerRouter = require('./routes/seller');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Set view engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Static files
app.use(express.static(path.join(__dirname, 'public')));

// Body parsers
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Security headers – allow Bootstrap CDN from jsdelivr.net
app.use(
  helmet.contentSecurityPolicy({
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "https://cdn.jsdelivr.net"],
      styleSrc: ["'self'", "https://cdn.jsdelivr.net", "'unsafe-inline'"],
      fontSrc: ["'self'", "https://cdn.jsdelivr.net"],
      imgSrc: ["'self'", "data:", "https://cdn.jsdelivr.net", "https://res.cloudinary.com"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: [],
    },
  })
);

// HTTP request logger
app.use(morgan('dev'));

// Method override for PUT/DELETE in forms
app.use(methodOverride('_method'));

// Session management with MongoDB store
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'default_secret',
    store: MongoStore.create({ mongoUrl: process.env.MONGO_URI }),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      secure: process.env.NODE_ENV === 'production',
    },
  })
);

// Flash messages
app.use(flash());

// Initialize Passport (stateless; sessions managed by express-session)
app.use(passport.initialize());

// Make user and flash messages available in all views
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  res.locals.success_msg = req.flash('success');
  res.locals.error_msg = req.flash('error');
  next();
});

// Enforce role selection for logged-in Google users before other routes
app.use(requireRoleSelected);

// Routes
// Mount auth routes before other routes
const authRouter = require('./routes/auth');
app.use('/', authRouter);

app.use('/', indexRouter);
app.use('/', productRouter);
app.use('/seller', sellerRouter);

// 404 handler – should be after all routes
app.use(notFound);

// Centralized error handler – after 404
app.use(errorHandler);

module.exports = app;

