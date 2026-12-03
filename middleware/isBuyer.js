// middleware/isBuyer.js
module.exports = function (req, res, next) {
  if (req.session && req.session.user && req.session.user.role === 'buyer') {
    return next();
  }
  req.flash('error', 'Access restricted to buyers');
  return res.redirect('/');
};
