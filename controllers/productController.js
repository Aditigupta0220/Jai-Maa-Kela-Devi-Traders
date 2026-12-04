const mongoose = require('mongoose');
const Product = require('../models/Product');

const PAGE_SIZE = 12;

const SORT_MAP = {
  newest: { createdAt: -1 },
  price_asc: { price: 1, createdAt: -1 },
  price_desc: { price: -1, createdAt: -1 },
};

/**
 * Escape special regex characters in user search text.
 */
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /
exports.getHome = async (req, res) => {
  let latestProducts = [];
  try {
    latestProducts = await Product.find({ isActive: true })
      .sort({ createdAt: -1 })
      .limit(4)
      .lean();
  } catch (err) {
    console.error('Home latest products failed:', err.name, err.message);
  }

  return res.render('home', {
    latestProducts,
    categories: Product.CATEGORIES,
  });
};

// GET /products
exports.listProducts = async (req, res, next) => {
  try {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    const rawCategory = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const rawSort = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'newest';

    const category = Product.CATEGORIES.includes(rawCategory) ? rawCategory : '';
    const sort = Object.prototype.hasOwnProperty.call(SORT_MAP, rawSort) ? rawSort : 'newest';

    const filter = { isActive: true };
    if (rawQ) {
      filter.name = new RegExp(escapeRegex(rawQ), 'i');
    }
    if (category) {
      filter.category = category;
    }

    const totalProducts = await Product.countDocuments(filter);
    const totalPages = Math.max(1, Math.ceil(totalProducts / PAGE_SIZE));

    const parsedPage = parseInt(req.query.page, 10);
    const currentPage = Math.min(
      Math.max(1, Number.isNaN(parsedPage) ? 1 : parsedPage),
      totalPages
    );

    const products = await Product.find(filter)
      .sort(SORT_MAP[sort])
      .skip((currentPage - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean();

    return res.render('products/list', {
      products,
      categories: Product.CATEGORIES,
      filters: {
        q: rawQ,
        category,
        sort,
      },
      pagination: {
        currentPage,
        totalPages,
        totalProducts,
      },
    });
  } catch (err) {
    return next(err);
  }
};

// GET /products/:id
exports.getProductDetail = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      const err = new Error('Product not found');
      err.status = 404;
      return next(err);
    }

    const product = await Product.findOne({ _id: id, isActive: true })
      .populate('seller', 'name -_id')
      .lean();

    if (!product) {
      const err = new Error('Product not found');
      err.status = 404;
      return next(err);
    }

    return res.render('products/detail', { product });
  } catch (err) {
    return next(err);
  }
};
