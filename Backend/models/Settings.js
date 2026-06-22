const mongoose = require('mongoose');

const SettingsSchema = new mongoose.Schema({
  offerBarText: {
    type: String,
    default: '✨ Special Offer: Get 10% off on all designs today! | Use code NANDHA10 ✨'
  },
  offerBarEnabled: {
    type: Boolean,
    default: true
  },
  heroImages: {
    type: [String],
    default: ['/hero-BG.jpeg']
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Settings', SettingsSchema);

