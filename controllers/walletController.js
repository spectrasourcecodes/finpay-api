// Wallet controller - handles deposits, withdrawals, balance checks
const Wallet = require('../models/Wallet');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const paystack = require('../config/paystack');
const { generateReference, generatePaymentReference } = require('../utils/generateRef');
const { successResponse, errorResponse } = require('../utils/response');
const { sendCreditAlert, sendDebitAlert, triggerWelcomeNotification } = require('../utils/notificationHelper');

// @desc    Get user wallet balance
// @route   GET /api/wallet/balance
// @access  Private
const getBalance = async (req, res) => {
  try {
    const wallet = await Wallet.findOne({ user: req.user.id });
    if (!wallet) {
      return errorResponse(res, 'Wallet not found', 404);
    }

    successResponse(res, 'Wallet balance retrieved', { wallet });
  } catch (error) {
    console.error('Get balance error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Initialize Naira deposit
// @route   POST /api/wallet/deposit/initialize
// @access  Private
const initializeDeposit = async (req, res) => {
  try {
    const { amount } = req.body;

    if (!amount || amount < 100) {
      return errorResponse(res, 'Minimum deposit amount is ₦100', 400);
    }

    const user = await User.findById(req.user.id);
    const reference = generatePaymentReference();

    // Initialize payment with Paystack
    const payment = await paystack.initializePayment(user.email, amount, reference);

    if (!payment.status) {
      return errorResponse(res, 'Payment initialization failed', 400);
    }

    // Create pending transaction
    await Transaction.create({
      user: req.user.id,
      type: 'deposit',
      asset: 'NGN',
      amount: amount,
      status: 'pending',
      reference: reference,
      description: `Deposit of ₦${amount} via Paystack`,
      metadata: { paymentReference: reference }
    });

    successResponse(res, 'Payment initialized', {
      authorizationUrl: payment.data.authorization_url,
      reference: reference
    });
  } catch (error) {
    console.error('Initialize deposit error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Verify deposit (webhook)
// @route   POST /api/wallet/deposit/verify
// @access  Public (webhook)
const verifyDeposit = async (req, res) => {
  try {
    const { reference } = req.body;

    // Verify payment with Paystack
    const verification = await paystack.verifyPayment(reference);

    if (!verification.status || verification.data.status !== 'success') {
      return errorResponse(res, 'Payment verification failed', 400);
    }

    // Find transaction
    const transaction = await Transaction.findOne({ reference: reference });
    if (!transaction) {
      return errorResponse(res, 'Transaction not found', 404);
    }

    // Check if already processed
    if (transaction.status === 'success') {
      return successResponse(res, 'Transaction already processed');
    }

    // Update transaction status
    transaction.status = 'success';
    await transaction.save();

    // Credit user wallet
    const wallet = await Wallet.findOne({ user: transaction.user });
    const oldBalance = wallet.nairaBalance;
    wallet.nairaBalance += transaction.amount;
    await wallet.save();

    // Send credit alert notification
    await sendCreditAlert(
      transaction.user,
      transaction.amount,
      wallet.nairaBalance,
      reference,
      `Deposit of ₦${transaction.amount} was successful`
    );

    successResponse(res, 'Deposit verified and wallet credited');
  } catch (error) {
    console.error('Verify deposit error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Verify bank account
// @route   POST /api/wallet/verify-account
// @access  Private
const verifyBankAccount = async (req, res) => {
  try {
    const { accountNumber, bankCode } = req.body;

    const result = await paystack.resolveAccountNumber(accountNumber, bankCode);

    if (!result.status) {
      return errorResponse(res, 'Account verification failed', 400);
    }

    successResponse(res, 'Account verified', {
      accountName: result.data.account_name,
      accountNumber: result.data.account_number
    });
  } catch (error) {
    console.error('Verify account error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Withdraw Naira
// @route   POST /api/wallet/withdraw
// @access  Private
const withdrawNaira = async (req, res) => {
  try {
    const { accountNumber, bankCode, bankName, amount, password } = req.body;

    // Check if amount is valid
    if (!amount || amount < 1000) {
      return errorResponse(res, 'Minimum withdrawal amount is ₦1000', 400);
    }

    // Get user wallet
    const wallet = await Wallet.findOne({ user: req.user.id });
    if (!wallet) {
      return errorResponse(res, 'Wallet not found', 404);
    }

    // Check sufficient balance
    if (wallet.nairaBalance < amount) {
      return errorResponse(res, 'Insufficient balance', 400);
    }

    // Get user details
    const user = await User.findById(req.user.id);
    const reference = generateReference('WDL');

    // Verify account again
    const verification = await paystack.resolveAccountNumber(accountNumber, bankCode);
    if (!verification.status) {
      return errorResponse(res, 'Account verification failed', 400);
    }

    // Create transfer recipient
    const recipient = await paystack.createTransferRecipient(
      verification.data.account_name,
      accountNumber,
      bankCode
    );

    if (!recipient.status) {
      return errorResponse(res, 'Failed to create transfer recipient', 400);
    }

    // Initiate transfer
    const transfer = await paystack.initiateTransfer(
      recipient.data.recipient_code,
      amount,
      reference
    );

    if (!transfer.status) {
      return errorResponse(res, 'Transfer failed', 400);
    }

    const oldBalance = wallet.nairaBalance;
    
    // Deduct from wallet
    wallet.nairaBalance -= amount;
    await wallet.save();

    // Create transaction record
    const transaction = await Transaction.create({
      user: req.user.id,
      type: 'withdrawal',
      asset: 'NGN',
      amount: amount,
      status: 'success',
      reference: reference,
      description: `Withdrawal of ₦${amount} to ${bankName} account ${accountNumber}`,
      metadata: {
        bankName,
        accountNumber,
        accountName: verification.data.account_name,
        transferCode: transfer.data.transfer_code
      }
    });

    // Send debit alert notification
    await sendDebitAlert(
      req.user.id,
      amount,
      wallet.nairaBalance,
      reference,
      `Withdrawal of ₦${amount} to ${bankName} account ${accountNumber}`
    );

    successResponse(res, 'Withdrawal successful', { transaction });
  } catch (error) {
    console.error('Withdrawal error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Transfer between users
// @route   POST /api/wallet/transfer
// @access  Private
const transferFunds = async (req, res) => {
  try {
    const { email, amount, description, password } = req.body;

    if (!email || !amount || amount < 100) {
      return errorResponse(res, 'Invalid transfer details', 400);
    }

    // Find recipient
    const recipient = await User.findOne({ email });
    if (!recipient) {
      return errorResponse(res, 'Recipient not found', 404);
    }

    // Check self transfer
    if (recipient._id.toString() === req.user.id) {
      return errorResponse(res, 'Cannot transfer to yourself', 400);
    }

    // Get sender wallet
    const senderWallet = await Wallet.findOne({ user: req.user.id });
    if (!senderWallet) {
      return errorResponse(res, 'Sender wallet not found', 404);
    }

    // Check sufficient balance
    if (senderWallet.nairaBalance < amount) {
      return errorResponse(res, 'Insufficient balance', 400);
    }

    // Get recipient wallet
    const recipientWallet = await Wallet.findOne({ user: recipient._id });
    if (!recipientWallet) {
      return errorResponse(res, 'Recipient wallet not found', 404);
    }

    const reference = generateReference('TRF');
    const senderOldBalance = senderWallet.nairaBalance;
    const recipientOldBalance = recipientWallet.nairaBalance;

    // Deduct from sender
    senderWallet.nairaBalance -= amount;
    await senderWallet.save();

    // Credit recipient
    recipientWallet.nairaBalance += amount;
    await recipientWallet.save();

    // Create transaction for sender
    await Transaction.create({
      user: req.user.id,
      type: 'transfer',
      asset: 'NGN',
      amount: amount,
      status: 'success',
      reference: reference + '-SEND',
      description: description || `Transfer to ${recipient.email}`,
      metadata: { 
        recipient: recipient.email,
        recipientId: recipient._id
      }
    });

    // Create transaction for recipient
    await Transaction.create({
      user: recipient._id,
      type: 'transfer',
      asset: 'NGN',
      amount: amount,
      status: 'success',
      reference: reference + '-RECV',
      description: description || `Transfer from ${req.user.email}`,
      metadata: { 
        sender: req.user.email,
        senderId: req.user.id
      }
    });

    // // Send debit alert to sender
    // await sendDebitAlert(
    //   req.user.id,
    //   amount,
    //   senderWallet.nairaBalance,
    //   reference,
    //   description || `Transfer to ${recipient.email}`
    // );

    // // Send credit alert to recipient
    // await sendCreditAlert(
    //   recipient._id,
    //   amount,
    //   recipientWallet.nairaBalance,
    //   reference,
    //   description || `Transfer from ${req.user.email}`
    // );

    successResponse(res, 'Transfer successful', { amount, recipient: recipient.email });
  } catch (error) {
    console.error('Transfer error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Initiate bank transfer (pending status)
// @route   POST /api/wallet/bank-transfer
// @access  Private
const initiateBankTransfer = async (req, res) => {
  try {
    const { amount, recipientAccount, recipientBank, recipientName, narration, password } = req.body;

    // Validate amount
    if (!amount || amount < 1000) {
      return errorResponse(res, 'Minimum transfer amount is ₦1000', 400);
    }

    // Get user wallet
    const wallet = await Wallet.findOne({ user: req.user.id });
    if (!wallet) {
      return errorResponse(res, 'Wallet not found', 404);
    }

    // Calculate fees
    const fee = 50 + (amount * 0.005);
    const totalAmount = amount + fee;

    // Check balance
    if (wallet.nairaBalance < totalAmount) {
      return errorResponse(res, 'Insufficient balance', 400);
    }

    // Generate reference
    const reference = generateReference('BANK-TRF');
    const oldBalance = wallet.nairaBalance;

    // Create pending transaction
    const transaction = await Transaction.create({
      user: req.user.id,
      type: 'withdrawal',
      asset: 'NGN',
      amount: amount,
      status: 'pending',
      reference: reference,
      description: `Bank transfer to ${recipientName} - ${recipientAccount} (${recipientBank})`,
      metadata: {
        recipientAccount,
        recipientBank,
        recipientName,
        narration,
        fee: fee,
        transferType: 'bank_transfer'
      }
    });

    // Deduct from wallet (hold funds)
    wallet.nairaBalance -= totalAmount;
    await wallet.save();

    // Send debit alert notification (pending status)
    await sendDebitAlert(
      req.user.id,
      totalAmount,
      wallet.nairaBalance,
      reference,
      `Bank transfer to ${recipientName} - ${recipientAccount} (${recipientBank}) - Pending processing`
    );

    successResponse(res, 'Bank transfer initiated successfully', {
      transaction,
      reference,
      message: 'Your transfer has been initiated and will be processed within 1-2 business days'
    });
  } catch (error) {
    console.error('Bank transfer error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Welcome notification when user registers
// @route   Called from authController after registration
// @access  Internal
const sendWelcomeNotification = async (userId, fullName, email) => {
  try {
    await triggerWelcomeNotification(userId, fullName, email);
  } catch (error) {
    console.error('Send welcome notification error:', error);
  }
};

module.exports = {
  getBalance,
  initializeDeposit,
  verifyDeposit,
  verifyBankAccount,
  withdrawNaira,
  transferFunds,
  initiateBankTransfer,
  sendWelcomeNotification
};