const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const Product = require('../models/Product');
const { uploadImage, deleteImage } = require('../services/imageService');

const MAX_IMAGES = 4;

/**
 * Find a product by ObjectId ensuring it belongs to the logged-in seller.
 */
async function findOwnedProduct(productId, sellerId) {
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    return null;
  }
  return Product.findOne({ _id: productId, seller: sellerId });
}

/**
 * Create a 404 Not Found error and forward it to the centralized handler.
 */
function forwardNotFound(next) {
  const err = new Error('Product not found');
  err.status = 404;
  return next(err);
}

/**
 * Upload an array of Multer file buffers to Cloudinary; clean up any uploaded
 * images if one of the uploads fails.
 */
async function uploadFilesWithRollback(files) {
  const uploaded = [];
  try {
    for (const file of files) {
      const result = await uploadImage(file.buffer);
      uploaded.push(result);
    }
    return uploaded;
  } catch (err) {
    for (const img of uploaded) {
      await deleteImage(img.publicId);
    }
    throw err;
  }
}

/**
 * Normalize removeImages checkbox input and keep only publicIds owned by the product.
 */
function extractValidRemovals(rawRemoveImages, productImages) {
  const requested = Array.isArray(rawRemoveImages)
    ? rawRemoveImages
    : rawRemoveImages
      ? [rawRemoveImages]
      : [];

  const ownedPublicIds = new Set(productImages.map(img => img.publicId));
  return new Set(requested.filter(id => typeof id === 'string' && ownedPublicIds.has(id)));
}

// GET /seller/dashboard
exports.getDashboard = async (req, res, next) => {
  try {
    const sellerId = req.session.user.id;
    const [totalProducts, lowStockCount, outOfStockCount, recentProducts] = await Promise.all([
      Product.countDocuments({ seller: sellerId }),
      Product.countDocuments({ seller: sellerId, stock: { $gte: 1, $lte: 5 } }),
      Product.countDocuments({ seller: sellerId, stock: 0 }),
      Product.find({ seller: sellerId }).sort({ createdAt: -1 }).limit(5),
    ]);

    return res.render('seller/dashboard', {
      totalProducts,
      lowStockCount,
      outOfStockCount,
      recentProducts,
    });
  } catch (err) {
    return next(err);
  }
};

// GET /seller/products
exports.getProducts = async (req, res, next) => {
  try {
    const products = await Product.find({ seller: req.session.user.id }).sort({ createdAt: -1 });
    return res.render('seller/products', { products });
  } catch (err) {
    return next(err);
  }
};

// GET /seller/products/new
exports.getNewProduct = (req, res) => {
  return res.render('seller/product-form', {
    product: null,
    old: {},
    categories: Product.CATEGORIES,
    units: Product.UNITS,
  });
};

// POST /seller/products
exports.postCreateProduct = async (req, res) => {
  const { name, description, category, price, unit, stock } = req.body;
  const old = { name, description, category, price, unit, stock };

  const errors = validationResult(req);
  const errorMessages = errors.array().map(e => e.msg);
  const files = req.files || [];

  if (files.length < 1) {
    errorMessages.push('Please upload at least 1 product image.');
  } else if (files.length > MAX_IMAGES) {
    errorMessages.push(`You can upload at most ${MAX_IMAGES} images.`);
  }

  // Only upload to Cloudinary after validation and image-count checks pass
  if (errorMessages.length > 0) {
    return res.status(422).render('seller/product-form', {
      error_msg: errorMessages,
      product: null,
      old,
      categories: Product.CATEGORIES,
      units: Product.UNITS,
    });
  }

  let uploadedImages = [];
  try {
    uploadedImages = await uploadFilesWithRollback(files);

    const product = new Product({
      name,
      description,
      category,
      price: Number(price),
      unit,
      stock: Number(stock),
      images: uploadedImages,
      seller: req.session.user.id,
    });

    await product.save();
    req.flash('success', 'Product created successfully.');
    return res.redirect('/seller/products');
  } catch (err) {
    // Roll back uploaded images if DB save failed after Cloudinary upload
    for (const img of uploadedImages) {
      await deleteImage(img.publicId);
    }
    console.error('Product create failed:', err.name, err.message);
    return res.status(500).render('seller/product-form', {
      error_msg: ['Could not create product right now. Please try again.'],
      product: null,
      old,
      categories: Product.CATEGORIES,
      units: Product.UNITS,
    });
  }
};

// GET /seller/products/:id/edit
exports.getEditProduct = async (req, res, next) => {
  try {
    const product = await findOwnedProduct(req.params.id, req.session.user.id);
    if (!product) {
      return forwardNotFound(next);
    }

    return res.render('seller/product-form', {
      product,
      old: null,
      categories: Product.CATEGORIES,
      units: Product.UNITS,
    });
  } catch (err) {
    return next(err);
  }
};

// PUT /seller/products/:id
exports.putUpdateProduct = async (req, res, next) => {
  try {
    const product = await findOwnedProduct(req.params.id, req.session.user.id);
    if (!product) {
      return forwardNotFound(next);
    }

    const { name, description, category, price, unit, stock } = req.body;
    const removeSet = extractValidRemovals(req.body.removeImages, product.images);
    const old = {
      name,
      description,
      category,
      price,
      unit,
      stock,
      removeImages: Array.from(removeSet),
    };

    const keptImages = product.images.filter(img => !removeSet.has(img.publicId));
    const newFiles = req.files || [];
    const totalImagesCount = keptImages.length + newFiles.length;

    const errors = validationResult(req);
    const errorMessages = errors.array().map(e => e.msg);

    if (totalImagesCount < 1) {
      errorMessages.push('A product must keep at least 1 image.');
    } else if (totalImagesCount > MAX_IMAGES) {
      errorMessages.push(`A product can have at most ${MAX_IMAGES} images in total.`);
    }

    // Only upload/delete on Cloudinary after validation and image-count checks pass
    if (errorMessages.length > 0) {
      return res.status(422).render('seller/product-form', {
        error_msg: errorMessages,
        product,
        old,
        categories: Product.CATEGORIES,
        units: Product.UNITS,
      });
    }

    let newlyUploaded = [];
    try {
      if (newFiles.length > 0) {
        newlyUploaded = await uploadFilesWithRollback(newFiles);
      }

      product.name = name;
      product.description = description;
      product.category = category;
      product.price = Number(price);
      product.unit = unit;
      product.stock = Number(stock);
      product.images = [...keptImages, ...newlyUploaded];
      product.seller = req.session.user.id;

      await product.save();
    } catch (err) {
      for (const img of newlyUploaded) {
        await deleteImage(img.publicId);
      }
      console.error('Product update failed:', err.name, err.message);
      return res.status(500).render('seller/product-form', {
        error_msg: ['Could not update product right now. Please try again.'],
        product,
        old,
        categories: Product.CATEGORIES,
        units: Product.UNITS,
      });
    }

    // Delete removed images from Cloudinary after DB save succeeds
    for (const publicId of removeSet) {
      await deleteImage(publicId);
    }

    req.flash('success', 'Product updated successfully.');
    return res.redirect('/seller/products');
  } catch (err) {
    console.error('Product update failed:', err.name, err.message);
    req.flash('error', 'Could not update product right now. Please try again.');
    return res.redirect('/seller/products');
  }
};

// DELETE /seller/products/:id
exports.deleteProduct = async (req, res, next) => {
  try {
    const product = await findOwnedProduct(req.params.id, req.session.user.id);
    if (!product) {
      return forwardNotFound(next);
    }

    const imagesToDelete = [...product.images];
    await Product.deleteOne({ _id: product._id, seller: req.session.user.id });

    for (const img of imagesToDelete) {
      await deleteImage(img.publicId);
    }

    req.flash('success', 'Product deleted successfully.');
    return res.redirect('/seller/products');
  } catch (err) {
    console.error('Product delete failed:', err.name, err.message);
    req.flash('error', 'Could not delete product right now. Please try again.');
    return res.redirect('/seller/products');
  }
};
