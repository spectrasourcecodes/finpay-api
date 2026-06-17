// Transaction model - records all financial activities
const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  type: {
    type: String,
    enum: ['deposit', 'withdrawal', 'transfer', 'admin_adjustment'],
    required: true,
  },
  asset: {
    type: String,
    enum: ['NGN', 'BTC', 'ETH', 'USDT'],
    required: true,
  },
  amount: {
    type: Number,
    required: true,
    min: 0,
  },
  status: {
    type: String,
    enum: ['pending', 'success', 'failed'],
    default: 'pending',
  },
  reference: {
    type: String,
    unique: true,
    required: true,
  },
  description: {
    type: String,
    required: true,
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Create indexes - REMOVED the duplicate reference index since we already have unique: true
// Only keep the compound indexes that are needed for queries
transactionSchema.index({ user: 1, createdAt: -1 });
// reference index is automatically created by unique: true

module.exports = mongoose.model('Transaction', transactionSchema);