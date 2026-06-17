// KYC routes
const express = require('express');
const { protect } = require('../middlewares/auth');
const { admin } = require('../middlewares/admin');
const upload = require('../middlewares/upload');
const {
  submitKyc,
  getKycStatus,
  getKycDetails,
  approveKyc,
  rejectKyc
} = require('../controllers/kycController');

const router = express.Router();

// User routes
router.get('/status', protect, getKycStatus);
router.post('/submit', protect, upload.fields([
  { name: 'passportPhoto', maxCount: 1 },
  { name: 'nationalId', maxCount: 1 },
  { name: 'driverLicense', maxCount: 1 },
  { name: 'ninSlip', maxCount: 1 }
]), submitKyc);

// Admin routes
router.get('/:userId', protect, admin, getKycDetails);
router.put('/approve/:userId', protect, admin, approveKyc);
router.put('/reject/:userId', protect, admin, rejectKyc);

module.exports = router;