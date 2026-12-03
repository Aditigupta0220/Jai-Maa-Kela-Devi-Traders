// Allows only logged-in sellers
module.exports = (req, res, next) => {
    if (req.session.user && req.session.user.role === 'seller') {
        return next();
    }
    req.flash('error', 'Access denied.');
    return res.redirect('/login');
};