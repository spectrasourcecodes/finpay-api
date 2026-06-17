// Paystack API configuration
const axios = require('axios');
const dotenv = require('dotenv');
dotenv.config();

// Make sure we have the secret key
const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;

// Log if key is missing (for debugging)
if (!PAYSTACK_SECRET) {
  console.error('❌ PAYSTACK_SECRET_KEY is not defined in environment variables');
}

// Initialize payment
const initializePayment = async (email, amount, reference) => {
  try {
    const response = await axios.post(
      'https://api.paystack.co/transaction/initialize',
      {
        email,
        amount: amount * 100, // Paystack uses kobo (multiply by 100)
        reference,
        callback_url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/dashboard`,
      },
      {
        headers: {
          Authorization: `Bearer ${PAYSTACK_SECRET}`,
          'Content-Type': 'application/json',
        },
      }
    );
    return response.data;
  } catch (error) {
    console.error('Paystack initialization error:', error.response?.data || error.message);
    throw error;
  }
};

// Verify payment
const verifyPayment = async (reference) => {
  try {
    const response = await axios.get(
      `https://api.paystack.co/transaction/verify/${reference}`,
      {
        headers: {
          Authorization: `Bearer ${PAYSTACK_SECRET}`,
        },
      }
    );
    return response.data;
  } catch (error) {
    console.error('Paystack verification error:', error.response?.data || error.message);
    throw error;
  }
};

// Resolve bank account
const resolveAccountNumber = async (accountNumber, bankCode) => {
  try {
    // Validate inputs
    if (!accountNumber || !bankCode) {
      throw new Error('Account number and bank code are required');
    }
    
    if (!PAYSTACK_SECRET) {
      throw new Error('Paystack secret key is not configured');
    }

    console.log('Resolving account:', { accountNumber, bankCode });
    console.log('Using Paystack secret key:', PAYSTACK_SECRET ? 'Key exists (hidden)' : 'No key found');

    const response = await axios.get(
      `https://api.paystack.co/bank/resolve?account_number=${accountNumber}&bank_code=${bankCode}`,
      {
        headers: {
          'Authorization': `Bearer ${PAYSTACK_SECRET}`,
          'Content-Type': 'application/json',
        },
      }
    );
    
    console.log('Paystack response:', response.data);
    return response.data;
  } catch (error) {
    console.error('Account resolution error:', error.response?.data || error.message);
    
    // Provide more specific error messages
    if (error.response?.status === 401) {
      throw new Error('Paystack authentication failed. Please check your API key.');
    }
    if (error.response?.status === 400) {
      throw new Error('Invalid account number or bank code');
    }
    throw error;
  }
};

// Create transfer recipient
const createTransferRecipient = async (name, accountNumber, bankCode) => {
  try {
    const response = await axios.post(
      'https://api.paystack.co/transferrecipient',
      {
        type: 'nuban',
        name,
        account_number: accountNumber,
        bank_code: bankCode,
        currency: 'NGN',
      },
      {
        headers: {
          Authorization: `Bearer ${PAYSTACK_SECRET}`,
          'Content-Type': 'application/json',
        },
      }
    );
    return response.data;
  } catch (error) {
    console.error('Create recipient error:', error.response?.data || error.message);
    throw error;
  }
};

// Initiate transfer
const initiateTransfer = async (recipientCode, amount, reference) => {
  try {
    const response = await axios.post(
      'https://api.paystack.co/transfer',
      {
        source: 'balance',
        amount: amount * 100,
        recipient: recipientCode,
        reference,
        reason: 'Withdrawal from fintech app',
      },
      {
        headers: {
          Authorization: `Bearer ${PAYSTACK_SECRET}`,
          'Content-Type': 'application/json',
        },
      }
    );
    return response.data;
  } catch (error) {
    console.error('Transfer initiation error:', error.response?.data || error.message);
    throw error;
  }
};

// Add this function to paystack.js if not already present
const listBanks = async () => {
  try {
    const response = await axios.get(
      'https://api.paystack.co/bank',
      {
        headers: {
          Authorization: `Bearer ${PAYSTACK_SECRET}`,
        },
      }
    );
    return response.data;
  } catch (error) {
    console.error('List banks error:', error.response?.data || error.message);
    throw error;
  }
};

// Make sure to export it
module.exports = {
  initializePayment,
  verifyPayment,
  resolveAccountNumber,
  createTransferRecipient,
  initiateTransfer,
  listBanks,
};