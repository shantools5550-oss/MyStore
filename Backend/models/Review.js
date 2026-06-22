const mongoose = require('mongoose');

const ReviewSchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
    index: true
  },
  authorName: {
    type: String,
    required: true,
    trim: true,
    maxlength: 80
  },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  comment: {
    type: String,
    required: true,
    trim: true,
    maxlength: 2000
  },
  adminReply: {
    type: String,
    default: '',
    trim: true,
    maxlength: 2000
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Review', ReviewSchema);
