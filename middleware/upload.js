const multer = require('multer');

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_FILES = 4;

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: MAX_FILES,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      const err = new Error('Only JPEG, PNG, and WebP images are allowed.');
      err.code = 'INVALID_FILE_TYPE';
      return cb(err);
    }
    return cb(null, true);
  },
});

const uploadArray = upload.array('images', MAX_FILES);

// Wrap Multer middleware so upload errors redirect with friendly flash messages
module.exports = (req, res, next) => {
  uploadArray(req, res, err => {
    if (!err) {
      return next();
    }

    let message = 'Image upload failed. Please try again.';
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Each image must be 5 MB or smaller.';
    } else if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
      message = 'You can upload up to 4 images at a time.';
    } else if (err.code === 'INVALID_FILE_TYPE') {
      message = err.message;
    }

    req.flash('error', message);
    const redirectTarget = req.params.id
      ? `/seller/products/${req.params.id}/edit`
      : '/seller/products/new';

    return req.session.save(() => res.redirect(redirectTarget));
  });
};
