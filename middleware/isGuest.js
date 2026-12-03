// middleware/isGuest.js
module.exports = function (req, res, next) {
  if (req.session && req.session.user) {
    // Already logged in – redirect to home (or dashboard placeholder)
    return res.redirect('/');
  }
  return next();
};
