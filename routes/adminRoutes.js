// Admin routes
const express = require('express');
const { protect } = require('../middlewares/auth');
const { admin } = require('../middlewares/admin');
const {
  verifyAdmin,
  getDashboardStats,
  getAllUsers,
  getUserDetails,
  updateUser,
  freezeUser,
  unfreezeUser,
  deleteUser,
  getAllWallets,
  getAllTransactions,
  getKycSubmissions,
  approveKyc,
  rejectKyc,
  getActivityLog,
  getSystemSettings,
  updateSystemSettings,
  updateWalletBalance,
  getUserWallet,
  getWalletTransactions,
  getAdminProfile,
  updateAdminProfile,
  changeAdminPassword,
} = require('../controllers/adminController');

// Add to adminRoutes.js
const {
  getAllNotifications,
  sendBulkNotification,
} = require('../controllers/notificationController');

const router = express.Router();

// All admin routes require authentication and admin role
router.use(protect, admin);

// Admin verification
router.get('/verify', verifyAdmin);

// Dashboard
router.get('/stats', getDashboardStats);

// User management
router.get('/users', getAllUsers);
router.get('/users/:userId', getUserDetails);
router.put('/users/:userId', updateUser);
router.put('/users/:userId/freeze', freezeUser);
router.put('/users/:userId/unfreeze', unfreezeUser);
router.delete('/users/:userId', deleteUser);

// Wallet management
router.get('/wallets', getAllWallets);

// Transaction management
router.get('/transactions', getAllTransactions);

// KYC management
router.get('/kyc', getKycSubmissions);
router.put('/kyc/:kycId/approve', approveKyc);
router.put('/kyc/:kycId/reject', rejectKyc);

// System
router.get('/activity-log', getActivityLog);
router.get('/settings', getSystemSettings);
router.put('/settings', updateSystemSettings);

// Wallet management
router.get('/wallets', getAllWallets);
router.get('/wallets/:userId', getUserWallet);
router.put('/wallets/:userId/balance', updateWalletBalance);
router.get('/wallets/:userId/transactions', getWalletTransactions);

// Admin profile routes
router.get('/profile', getAdminProfile);
router.put('/profile', updateAdminProfile);
router.put('/change-password', changeAdminPassword);

// notification routes
router.get('/notifications', getAllNotifications);
router.post('/notifications/bulk', sendBulkNotification);

module.exports = router;