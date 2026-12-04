const express = require('express');
const { listProducts, getProductDetail } = require('../controllers/productController');

const router = express.Router();

// Public product catalog routes
router.get('/products', listProducts);
router.get('/products/:id', getProductDetail);

module.exports = router;
