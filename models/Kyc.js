// KYC model - stores user verification documents
const mongoose = require('mongoose');

const kycSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },
  passportPhoto: {
    type: String, // File path
    required: true,
  },
  nationalId: {
    type: String, // File path
    required: true,
  },
  driverLicense: {
    type: String, // File path
  },
  ninSlip: {
    type: String, // File path
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending',
  },
  rejectionReason: {
    type: String,
    default: '',
  },
  submittedAt: {
    type: Date,
    default: Date.now,
  },
  reviewedAt: {
    type: Date,
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
});

module.exports = mongoose.model('Kyc', kycSchema);