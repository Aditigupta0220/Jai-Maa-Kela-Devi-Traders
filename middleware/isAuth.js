// middleware/isAuth.js
module.exports = function (req, res, next) {
  if (req.session && req.session.user) {
    return next();
  }
  req.flash('error', 'Please log in to continue');
  return res.redirect('/login');
};
