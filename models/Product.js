const mongoose = require('mongoose');

const CATEGORIES = [
  'Cement',
  'Steel & TMT',
  'Bricks & Blocks',
  'Sand & Aggregates',
  'Tiles',
  'Paints',
  'Plumbing',
  'Electrical',
  'Hardware',
  'Other',
];

const UNITS = ['piece', 'kg', 'bag', 'ton', 'sq ft', 'meter', 'litre'];

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    category: {
      type: String,
      required: true,
      enum: CATEGORIES,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    unit: {
      type: String,
      required: true,
      enum: UNITS,
    },
    stock: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Stock must be an integer',
      },
    },
    images: [
      {
        url: { type: String, required: true },
        publicId: { type: String, required: true },
      },
    ],
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Indexes for public catalog filtering and sorting
productSchema.index({ category: 1 });
productSchema.index({ price: 1 });
productSchema.index({ createdAt: -1 });

const Product = mongoose.model('Product', productSchema);
Product.CATEGORIES = CATEGORIES;
Product.UNITS = UNITS;

module.exports = Product;
