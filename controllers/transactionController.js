// Transaction controller - handles transaction history
const Transaction = require('../models/Transaction');
const { successResponse, errorResponse } = require('../utils/response');

// @desc    Get user transactions
// @route   GET /api/transactions
// @access  Private
const getTransactions = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const transactions = await Transaction.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Transaction.countDocuments({ user: req.user.id });

    successResponse(res, 'Transactions retrieved', {
      transactions,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      totalTransactions: total
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Get transaction by reference
// @route   GET /api/transactions/:reference
// @access  Private
const getTransactionByReference = async (req, res) => {
  try {
    const transaction = await Transaction.findOne({ 
      reference: req.params.reference,
      user: req.user.id 
    });

    if (!transaction) {
      return errorResponse(res, 'Transaction not found', 404);
    }

    successResponse(res, 'Transaction retrieved', { transaction });
  } catch (error) {
    console.error('Get transaction error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Get transaction summary
// @route   GET /api/transactions/summary
// @access  Private
const getTransactionSummary = async (req, res) => {
  try {
    const totalDeposits = await Transaction.aggregate([
      { $match: { user: req.user._id, type: 'deposit', status: 'success' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    const totalWithdrawals = await Transaction.aggregate([
      { $match: { user: req.user._id, type: 'withdrawal', status: 'success' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    const totalTransfers = await Transaction.aggregate([
      { $match: { user: req.user._id, type: 'transfer', status: 'success' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    successResponse(res, 'Transaction summary', {
      totalDeposits: totalDeposits[0]?.total || 0,
      totalWithdrawals: totalWithdrawals[0]?.total || 0,
      totalTransfers: totalTransfers[0]?.total || 0
    });
  } catch (error) {
    console.error('Get summary error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

module.exports = {
  getTransactions,
  getTransactionByReference,
  getTransactionSummary,
};