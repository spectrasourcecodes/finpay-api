// Wallet model - stores user balances
const mongoose = require('mongoose');

const walletSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },
  nairaBalance: {
    type: Number,
    default: 0,
    min: 0,
  },
  btcBalance: {
    type: Number,
    default: 0,
    min: 0,
  },
  ethBalance: {
    type: Number,
    default: 0,
    min: 0,
  },
  usdtBalance: {
    type: Number,
    default: 0,
    min: 0,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

// Update timestamp on save
walletSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Wallet', walletSchema);