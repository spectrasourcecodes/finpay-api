// Bank controller - fetches banks from Paystack
const paystack = require('../config/paystack');
const { successResponse, errorResponse } = require('../utils/response');

// @desc    Get all banks from Paystack
// @route   GET /api/banks
// @access  Private
const getBanks = async (req, res) => {
  try {
    const response = await paystack.listBanks();
    
    if (!response.status) {
      return errorResponse(res, 'Failed to fetch banks', 400);
    }
    
    // Filter only active banks and format the response
    const banks = response.data
      .filter(bank => bank.active === true)
      .map(bank => ({
        code: bank.code,
        name: bank.name,
        slug: bank.slug,
        currency: bank.currency,
        type: bank.type,
        paystack_bank_id: bank.id
      }));
    
    successResponse(res, 'Banks retrieved successfully', { banks });
  } catch (error) {
    console.error('Get banks error:', error);
    errorResponse(res, 'Failed to fetch banks from Paystack', 500);
  }
};

// @desc    Get bank by code
// @route   GET /api/banks/:code
// @access  Private
const getBankByCode = async (req, res) => {
  try {
    const { code } = req.params;
    const response = await paystack.listBanks();
    
    if (!response.status) {
      return errorResponse(res, 'Failed to fetch banks', 400);
    }
    
    const bank = response.data.find(b => b.code === code);
    
    if (!bank) {
      return errorResponse(res, 'Bank not found', 404);
    }
    
    successResponse(res, 'Bank retrieved successfully', { bank });
  } catch (error) {
    console.error('Get bank error:', error);
    errorResponse(res, 'Failed to fetch bank', 500);
  }
};

module.exports = {
  getBanks,
  getBankByCode,
};