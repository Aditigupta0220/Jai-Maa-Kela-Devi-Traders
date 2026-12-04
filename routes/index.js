const express = require('express');
const { getHome } = require('../controllers/productController');

const router = express.Router();

// Home page route
router.get('/', getHome);

module.exports = router;
