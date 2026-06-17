// Transaction routes
const express = require('express');
const { protect } = require('../middlewares/auth');
const {
  getTransactions,
  getTransactionByReference,
  getTransactionSummary
} = require('../controllers/transactionController');

const router = express.Router();

// All routes require authentication
router.use(protect);

router.get('/', getTransactions);
router.get('/summary', getTransactionSummary);
router.get('/:reference', getTransactionByReference);

module.exports = router;