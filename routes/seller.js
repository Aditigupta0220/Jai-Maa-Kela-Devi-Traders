const express = require('express');
const rateLimit = require('express-rate-limit');
const isAuth = require('../middleware/isAuth');
const isSeller = require('../middleware/isSeller');
const uploadImages = require('../middleware/upload');
const { productValidator } = require('../middleware/validators');
const {
  getDashboard,
  getProducts,
  getNewProduct,
  postCreateProduct,
  getEditProduct,
  putUpdateProduct,
  deleteProduct,
} = require('../controllers/sellerController');

// Separate rate limiter for seller write operations: 60 requests per 15 minutes per IP
const sellerWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: 'Too many requests, please try again later.',
});

const router = express.Router();

// All seller routes require an authenticated seller
router.use(isAuth, isSeller);

router.get('/dashboard', getDashboard);
router.get('/products', getProducts);
router.get('/products/new', getNewProduct);
router.post('/products', sellerWriteLimiter, uploadImages, productValidator, postCreateProduct);
router.get('/products/:id/edit', getEditProduct);
router.put('/products/:id', sellerWriteLimiter, uploadImages, productValidator, putUpdateProduct);
router.delete('/products/:id', sellerWriteLimiter, deleteProduct);

module.exports = router;
