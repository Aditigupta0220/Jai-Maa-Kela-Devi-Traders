// Redirect logged-in users who still need to choose a role
module.exports = (req, res, next) => {
  if (req.session && req.session.user && req.session.user.roleSelected === false) {
    if (req.path === '/choose-role' || req.path === '/logout') {
      return next();
    }
    return res.redirect('/choose-role');
  }
  return next();
};
