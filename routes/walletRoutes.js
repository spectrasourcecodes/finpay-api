// Wallet routes
const express = require('express');
const { protect } = require('../middlewares/auth');
const {
  getBalance,
  initializeDeposit,
  verifyDeposit,
  verifyBankAccount,
  withdrawNaira,
  transferFunds,
  initiateBankTransfer
} = require('../controllers/walletController');

const router = express.Router();

// All routes require authentication
router.use(protect);

// Wallet balance
router.get('/balance', getBalance);

// Deposits
router.post('/deposit/initialize', initializeDeposit);
router.post('/deposit/verify', verifyDeposit); // Webhook endpoint

// Withdrawals
router.post('/verify-account', verifyBankAccount);
router.post('/withdraw', withdrawNaira);

// Transfers
router.post('/transfer', transferFunds);

// Add this route
router.post('/bank-transfer', initiateBankTransfer);

module.exports = router;