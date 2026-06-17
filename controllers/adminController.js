// Admin controller - handles all admin operations
const User = require('../models/User');
const Wallet = require('../models/Wallet');
const Transaction = require('../models/Transaction');
const Kyc = require('../models/Kyc');
const { successResponse, errorResponse } = require('../utils/response');
const { generateReference } = require('../utils/generateRef');
// Add this at the top of adminController.js with other imports
// @desc    Admin login verification
// @route   POST /api/admin/verify
// @access  Private/Admin
const verifyAdmin = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    
    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }
    
    if (!user.isAdmin) {
      return errorResponse(res, 'Admin access required', 403);
    }
    
    successResponse(res, 'Admin verified', { user });
  } catch (error) {
    console.error('Admin verification error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Get dashboard statistics
// @route   GET /api/admin/stats
// @access  Private/Admin
const getDashboardStats = async (req, res) => {
  try {
    const [
      totalUsers,
      activeUsers,
      frozenUsers,
      totalTransactions,
      totalDeposits,
      totalWithdrawals,
      totalTransfers,
      totalSystemBalance,
      pendingKyc,
      approvedKyc,
      rejectedKyc,
      todayTransactions,
      thisMonthTransactions
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isFrozen: false }),
      User.countDocuments({ isFrozen: true }),
      Transaction.countDocuments(),
      Transaction.aggregate([
        { $match: { type: 'deposit', status: 'success' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),
      Transaction.aggregate([
        { $match: { type: 'withdrawal', status: 'success' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),
      Transaction.aggregate([
        { $match: { type: 'transfer', status: 'success' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),
      Wallet.aggregate([
        { $group: { _id: null, total: { $sum: '$nairaBalance' } } }
      ]),
      Kyc.countDocuments({ status: 'pending' }),
      Kyc.countDocuments({ status: 'approved' }),
      Kyc.countDocuments({ status: 'rejected' }),
      Transaction.countDocuments({
        createdAt: { $gte: new Date().setHours(0, 0, 0, 0) }
      }),
      Transaction.countDocuments({
        createdAt: { $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) }
      })
    ]);

    const stats = {
      totalUsers,
      activeUsers,
      frozenUsers,
      totalTransactions,
      totalDeposits: totalDeposits[0]?.total || 0,
      totalWithdrawals: totalWithdrawals[0]?.total || 0,
      totalTransfers: totalTransfers[0]?.total || 0,
      totalSystemBalance: totalSystemBalance[0]?.total || 0,
      pendingKyc,
      approvedKyc,
      rejectedKyc,
      todayTransactions,
      thisMonthTransactions
    };

    successResponse(res, 'Dashboard statistics retrieved', stats);
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Get all users with pagination and filters
// @route   GET /api/admin/users
// @access  Private/Admin
const getAllUsers = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;
    const search = req.query.search || '';
    const status = req.query.status || 'all';

    let query = {};
    
    if (search) {
      query.$or = [
        { fullName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } }
      ];
    }
    
    if (status === 'active') {
      query.isFrozen = false;
    } else if (status === 'frozen') {
      query.isFrozen = true;
    }

    const users = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await User.countDocuments(query);

    // Get wallet balances for each user
    const usersWithWallets = await Promise.all(
      users.map(async (user) => {
        const wallet = await Wallet.findOne({ user: user._id });
        return {
          ...user.toObject(),
          walletBalance: wallet?.nairaBalance || 0
        };
      })
    );

    successResponse(res, 'Users retrieved', {
      users: usersWithWallets,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      totalUsers: total,
      limit
    });
  } catch (error) {
    console.error('Get all users error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Get single user details with wallet and transactions
// @route   GET /api/admin/users/:userId
// @access  Private/Admin
const getUserDetails = async (req, res) => {
  try {
    const { userId } = req.params;
    
    const user = await User.findById(userId).select('-password');
    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    const wallet = await Wallet.findOne({ user: userId });
    const kyc = await Kyc.findOne({ user: userId });
    const transactions = await Transaction.find({ user: userId })
      .sort({ createdAt: -1 })
      .limit(10);

    successResponse(res, 'User details retrieved', {
      user,
      wallet,
      kyc,
      recentTransactions: transactions
    });
  } catch (error) {
    console.error('Get user details error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Update user (admin)
// @route   PUT /api/admin/users/:userId
// @access  Private/Admin
const updateUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const { fullName, email, phone, isAdmin } = req.body;

    const user = await User.findById(userId);
    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    if (fullName) user.fullName = fullName;
    if (email) user.email = email;
    if (phone) user.phone = phone;
    if (typeof isAdmin === 'boolean') user.isAdmin = isAdmin;

    await user.save();

    successResponse(res, 'User updated successfully', {
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        isAdmin: user.isAdmin,
        isFrozen: user.isFrozen
      }
    });
  } catch (error) {
    console.error('Update user error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Freeze user account
// @route   PUT /api/admin/users/:userId/freeze
// @access  Private/Admin
const freezeUser = async (req, res) => {
  try {
    const { userId } = req.params;
    
    const user = await User.findById(userId);
    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    if (user.isAdmin) {
      return errorResponse(res, 'Cannot freeze an admin account', 403);
    }

    user.isFrozen = true;
    await user.save();

    successResponse(res, 'User account frozen successfully', {
      userId: user._id,
      isFrozen: user.isFrozen
    });
  } catch (error) {
    console.error('Freeze user error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Unfreeze user account
// @route   PUT /api/admin/users/:userId/unfreeze
// @access  Private/Admin
const unfreezeUser = async (req, res) => {
  try {
    const { userId } = req.params;
    
    const user = await User.findById(userId);
    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    user.isFrozen = false;
    await user.save();

    successResponse(res, 'User account unfrozen successfully', {
      userId: user._id,
      isFrozen: user.isFrozen
    });
  } catch (error) {
    console.error('Unfreeze user error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Delete user account
// @route   DELETE /api/admin/users/:userId
// @access  Private/Admin
const deleteUser = async (req, res) => {
  try {
    const { userId } = req.params;
    
    const user = await User.findById(userId);
    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    if (user.isAdmin) {
      return errorResponse(res, 'Cannot delete an admin account', 403);
    }

    // Delete associated data
    await Wallet.findOneAndDelete({ user: userId });
    await Kyc.findOneAndDelete({ user: userId });
    await Transaction.deleteMany({ user: userId });
    await User.findByIdAndDelete(userId);

    successResponse(res, 'User account deleted successfully');
  } catch (error) {
    console.error('Delete user error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Get all wallets
// @route   GET /api/admin/wallets
// @access  Private/Admin
const getAllWallets = async (req, res) => {
  try {
    const wallets = await Wallet.find({})
      .populate('user', 'fullName email phone')
      .sort({ nairaBalance: -1 });

    successResponse(res, 'Wallets retrieved', { wallets });
  } catch (error) {
    console.error('Get wallets error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Get all transactions with filters
// @route   GET /api/admin/transactions
// @access  Private/Admin
const getAllTransactions = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;
    const type = req.query.type || 'all';
    const status = req.query.status || 'all';
    const startDate = req.query.startDate;
    const endDate = req.query.endDate;

    let query = {};
    
    if (type !== 'all') query.type = type;
    if (status !== 'all') query.status = status;
    
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const transactions = await Transaction.find(query)
      .populate('user', 'fullName email phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Transaction.countDocuments(query);
    const totalAmount = await Transaction.aggregate([
      { $match: query },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    successResponse(res, 'Transactions retrieved', {
      transactions,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      totalTransactions: total,
      totalAmount: totalAmount[0]?.total || 0,
      limit
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Get KYC submissions with filters
// @route   GET /api/admin/kyc
// @access  Private/Admin
const getKycSubmissions = async (req, res) => {
  try {
    const status = req.query.status || 'pending';
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const query = status !== 'all' ? { status } : {};
    
    const submissions = await Kyc.find(query)
      .populate('user', 'fullName email phone createdAt')
      .populate('reviewedBy', 'fullName email')
      .sort({ submittedAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Kyc.countDocuments(query);

    successResponse(res, 'KYC submissions retrieved', {
      submissions,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      totalSubmissions: total
    });
  } catch (error) {
    console.error('Get KYC submissions error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Approve KYC
// @route   PUT /api/admin/kyc/:kycId/approve
// @access  Private/Admin
const approveKyc = async (req, res) => {
  try {
    const { kycId } = req.params;
    
    const kyc = await Kyc.findById(kycId);
    if (!kyc) {
      return errorResponse(res, 'KYC submission not found', 404);
    }

    kyc.status = 'approved';
    kyc.reviewedAt = Date.now();
    kyc.reviewedBy = req.user.id;
    await kyc.save();

    successResponse(res, 'KYC approved successfully');
  } catch (error) {
    console.error('Approve KYC error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Reject KYC
// @route   PUT /api/admin/kyc/:kycId/reject
// @access  Private/Admin
const rejectKyc = async (req, res) => {
  try {
    const { kycId } = req.params;
    const { reason } = req.body;
    
    const kyc = await Kyc.findById(kycId);
    if (!kyc) {
      return errorResponse(res, 'KYC submission not found', 404);
    }

    kyc.status = 'rejected';
    kyc.rejectionReason = reason || 'No reason provided';
    kyc.reviewedAt = Date.now();
    kyc.reviewedBy = req.user.id;
    await kyc.save();

    successResponse(res, 'KYC rejected');
  } catch (error) {
    console.error('Reject KYC error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Get admin activity log
// @route   GET /api/admin/activity-log
// @access  Private/Admin
const getActivityLog = async (req, res) => {
  try {
    // This would typically fetch from an activity log collection
    // For now, return recent admin actions from transactions
    const recentActions = await Transaction.find({
      $or: [
        { 'metadata.adminId': { $exists: true } },
        { 'metadata.performedBy': { $exists: true } }
      ]
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('user', 'fullName email');

    successResponse(res, 'Activity log retrieved', { activities: recentActions });
  } catch (error) {
    console.error('Get activity log error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Get system settings
// @route   GET /api/admin/settings
// @access  Private/Admin
const getSystemSettings = async (req, res) => {
  try {
    // Fetch system settings from database or config
    const settings = {
      maintenanceMode: false,
      depositFee: 1.5,
      withdrawalFee: 0.5,
      transferFee: 0,
      minDeposit: 100,
      maxDeposit: 1000000,
      minWithdrawal: 1000,
      maxWithdrawal: 500000,
      supportedCrypto: ['BTC', 'ETH', 'USDT']
    };
    
    successResponse(res, 'System settings retrieved', settings);
  } catch (error) {
    console.error('Get system settings error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Update system settings
// @route   PUT /api/admin/settings
// @access  Private/Admin
const updateSystemSettings = async (req, res) => {
  try {
    const updates = req.body;
    // Update settings in database
    // This would typically update a Settings collection
    
    successResponse(res, 'System settings updated', updates);
  } catch (error) {
    console.error('Update system settings error:', error);
    errorResponse(res, 'Server error', 500);
  }
};


// @desc    Update user wallet balance (admin)
// @route   PUT /api/admin/wallets/:userId/balance
// @access  Private/Admin
const updateWalletBalance = async (req, res) => {
  try {
    const { userId } = req.params;
    const { asset, amount, reason } = req.body;

    // Validate inputs
    if (!userId || !asset || amount === undefined) {
      return errorResponse(res, 'Missing required fields', 400);
    }

    // Validate asset type
    const validAssets = ['NGN', 'btc', 'eth', 'usdt'];
    if (!validAssets.includes(asset)) {
      return errorResponse(res, 'Invalid asset type. Must be NGN, btc, eth, or usdt', 400);
    }

    // Check if user exists
    const user = await User.findById(userId);
    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    // Find wallet
    let wallet = await Wallet.findOne({ user: userId });
    if (!wallet) {
      // Create wallet if doesn't exist
      wallet = new Wallet({
        user: userId,
        nairaBalance: 0,
        btcBalance: 0,
        ethBalance: 0,
        usdtBalance: 0
      });
    }

    // Map asset to correct field name
    const balanceFieldMap = {
      'NGN': 'nairaBalance',
      'btc': 'btcBalance',
      'eth': 'ethBalance',
      'usdt': 'usdtBalance'
    };

    const balanceField = balanceFieldMap[asset];
    
    // Get old balance
    const oldBalance = wallet[balanceField] || 0;
    console.log(`Current ${asset} balance:`, oldBalance);
    console.log(`Amount to ${amount > 0 ? 'add' : 'subtract'}:`, amount);

    const newBalance = oldBalance + amount;

    // Check for negative balance
    if (newBalance < 0) {
      return errorResponse(res, `Cannot have negative balance for ${asset}`, 400);
    }

    // Update balance using the correct field
    wallet[balanceField] = newBalance;
    await wallet.save();

    console.log(`Updated ${asset} balance to:`, newBalance);

    // Generate reference for transaction 
    const reference = generateReference('ADMIN');

    // Create transaction record
    const transaction = new Transaction({
      user: userId,
      type: 'admin_adjustment',
      asset: asset.toUpperCase(),
      amount: Math.abs(amount),
      status: 'success',
      reference,
      description: reason || `Admin ${amount > 0 ? 'credited' : 'debited'} ${Math.abs(amount)} ${asset.toUpperCase()}`,
      metadata: {
        adminId: req.user.id,
        adminName: req.user.fullName,
        adjustmentType: amount > 0 ? 'credit' : 'debit',
        previousBalance: oldBalance,
        newBalance: newBalance,
        balanceField: balanceField
      }
    });
    await transaction.save();

    // Get the updated wallet with populated user data
    const updatedWallet = await Wallet.findOne({ user: userId })
      .populate('user', 'fullName email phone');

    successResponse(res, 'Wallet balance updated successfully', {
      wallet: updatedWallet,
      user: {
        id: user._id,
        name: user.fullName,
        email: user.email
      },
      asset: asset.toUpperCase(),
      oldBalance,
      newBalance,
      adjustment: amount,
      transaction: {
        reference,
        description: transaction.description,
        date: transaction.createdAt
      }
    });
  } catch (error) {
    console.error('Update wallet balance error:', error);
    errorResponse(res, 'Server error: ' + error.message, 500);
  }
};

// @desc    Get single user wallet details
// @route   GET /api/admin/wallets/:userId
// @access  Private/Admin
const getUserWallet = async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(userId).select('-password');
    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    let wallet = await Wallet.findOne({ user: userId });
    if (!wallet) {
      wallet = {
        nairaBalance: 0,
        btcBalance: 0,
        ethBalance: 0,
        usdtBalance: 0
      };
    }

    const transactions = await Transaction.find({ user: userId, type: 'admin_adjustment' })
      .sort({ createdAt: -1 })
      .limit(20);

    successResponse(res, 'Wallet details retrieved', {
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone
      },
      wallet,
      recentAdjustments: transactions
    });
  } catch (error) {
    console.error('Get user wallet error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Get wallet transaction history
// @route   GET /api/admin/wallets/:userId/transactions
// @access  Private/Admin
const getWalletTransactions = async (req, res) => {
  try {
    const { userId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const transactions = await Transaction.find({ user: userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Transaction.countDocuments({ user: userId });

    successResponse(res, 'Wallet transactions retrieved', {
      transactions,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      totalTransactions: total
    });
  } catch (error) {
    console.error('Get wallet transactions error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Get admin profile
// @route   GET /api/admin/profile
// @access  Private/Admin
const getAdminProfile = async (req, res) => {
  try {
    const admin = await User.findById(req.user.id).select('-password');
    if (!admin) {
      return errorResponse(res, 'Admin not found', 404);
    }
    successResponse(res, 'Admin profile retrieved', { admin });
  } catch (error) {
    console.error('Get admin profile error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Update admin profile
// @route   PUT /api/admin/profile
// @access  Private/Admin
const updateAdminProfile = async (req, res) => {
  try {
    const { fullName, phone } = req.body;
    
    const admin = await User.findById(req.user.id);
    if (!admin) {
      return errorResponse(res, 'Admin not found', 404);
    }

    if (fullName) admin.fullName = fullName;
    if (phone) admin.phone = phone;

    await admin.save();

    const updatedAdmin = {
      id: admin._id,
      fullName: admin.fullName,
      email: admin.email,
      phone: admin.phone,
      isAdmin: admin.isAdmin
    };

    successResponse(res, 'Profile updated successfully', { admin: updatedAdmin });
  } catch (error) {
    console.error('Update admin profile error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Change admin password
// @route   PUT /api/admin/change-password
// @access  Private/Admin
const changeAdminPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    const admin = await User.findById(req.user.id);
    if (!admin) {
      return errorResponse(res, 'Admin not found', 404);
    }

    const isPasswordValid = await admin.comparePassword(currentPassword);
    if (!isPasswordValid) {
      return errorResponse(res, 'Current password is incorrect', 401);
    }

    admin.password = newPassword;
    await admin.save();

    successResponse(res, 'Password changed successfully');
  } catch (error) {
    console.error('Change admin password error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

module.exports = {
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
};