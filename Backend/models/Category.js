const mongoose = require('mongoose');

const CategorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    default: ''
  },
  imageUrl: {
    type: String,
    default: ''
  },
  displayOnHome: {
    type: Boolean,
    default: true
  },
  icon: {
    type: String,
    default: 'gift' // e.g. '3d-cube', 'nameboard', 'laser', 'carving', 'neon', 'gift'
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Category', CategorySchema);
