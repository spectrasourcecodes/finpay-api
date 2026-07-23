// Authentication controller - handles registration, login, profile
const User = require('../models/User');
const Wallet = require('../models/Wallet');
const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const { successResponse, errorResponse } = require('../utils/response');
// Add to authController.js registration function
const { triggerWelcomeNotification } = require('../utils/notificationHelper');


// Generate JWT token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '30d',
  });
};

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res) => {
  try {
    // Validate request
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return errorResponse(res, 'Validation failed', 400, errors.array());
    }

    const { fullName, email, phone, password } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ email }, { phone }]
    });

    if (existingUser) {
      return errorResponse(
        res,
        'User already exists with this email or phone',
        400
      );
    }

    // Create user
    const user = await User.create({
      fullName,
      email,
      phone,
      password
    });

    // Create user's wallet
    await Wallet.create({
      user: user._id,
      nairaBalance: 0,
      btcBalance: 0,
      ethBalance: 0,
      usdtBalance: 0
    });

    // Generate authentication token
    const token = generateToken(user._id);

    // Send welcome notification (do not interrupt registration if it fails)
    try {
      await triggerWelcomeNotification(
        user._id,
        user.fullName,
        user.email
      );
    } catch (notificationError) {
      console.error(
        'Welcome notification failed:',
        notificationError.message || notificationError
      );
    }

    // Prepare response
    const userData = {
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      isAdmin: user.isAdmin
    };

    return successResponse(
      res,
      'Registration successful',
      {
        user: userData,
        token
      },
      201
    );

  } catch (error) {
    console.error('Registration error:', error);
    return errorResponse(
      res,
      'Server error during registration',
      500
    );
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Check if user exists
    const user = await User.findOne({ email });
    if (!user) {
      return errorResponse(res, 'Invalid credentials', 401);
    }

    // Check password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return errorResponse(res, 'Invalid credentials', 401);
    }

    // Check if account is frozen
    if (user.isFrozen) {
      return errorResponse(res, 'Account is frozen. Please contact support', 403);
    }

    // Generate token
    const token = generateToken(user._id);

    // Return user data
    const userData = {
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      isAdmin: user.isAdmin,
    };

    successResponse(res, 'Login successful', { user: userData, token });
  } catch (error) {
    console.error('Login error:', error);
    errorResponse(res, 'Server error during login', 500);
  }
};

// @desc    Get user profile
// @route   GET /api/auth/profile
// @access  Private
const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    successResponse(res, 'Profile retrieved', { user });
  } catch (error) {
    console.error('Get profile error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
const updateProfile = async (req, res) => {
  try {
    const { fullName, phone } = req.body;
    
    const user = await User.findById(req.user.id);
    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    // Update fields
    if (fullName) user.fullName = fullName;
    if (phone) user.phone = phone;

    await user.save();

    const userData = {
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      isAdmin: user.isAdmin,
    };

    successResponse(res, 'Profile updated successfully', { user: userData });
  } catch (error) {
    console.error('Update profile error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Change password
// @route   PUT /api/auth/change-password
// @access  Private
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user.id);
    
    // Verify current password
    const isPasswordValid = await user.comparePassword(currentPassword);
    if (!isPasswordValid) {
      return errorResponse(res, 'Current password is incorrect', 401);
    }

    // Update password
    user.password = newPassword;
    await user.save();

    successResponse(res, 'Password changed successfully');
  } catch (error) {
    console.error('Change password error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// backend/src/controllers/authController.js - Add this function
const verifyPassword = async (req, res) => {
  try {
    const { password } = req.body;
    
    if (!password) {
      return errorResponse(res, 'Password is required', 400);
    }
    
    const user = await User.findById(req.user.id);
    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }
    
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return errorResponse(res, 'Invalid password', 400);
    }
    
    successResponse(res, 'Password verified successfully');
  } catch (error) {
    console.error('Password verification error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Forgot password - Generate and send new password
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return errorResponse(res, 'Email is required', 400);
    }

    // Find user by email
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return errorResponse(res, 'No account found with this email address', 404);
    }

    // Generate random password
    const generateRandomPassword = () => {
      const length = 10;
      const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%";
      let password = "";
      for (let i = 0; i < length; i++) {
        const randomIndex = Math.floor(Math.random() * charset.length);
        password += charset[randomIndex];
      }
      return password;
    };

    const newPassword = generateRandomPassword();
    
    // Update user password (it will be hashed by the pre-save middleware)
    user.password = newPassword;
    await user.save();

    // Send email with new password
    const { sendEmail, emailTemplates } = require('../utils/emailService');
    
    const emailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #1a1a2e; color: #fff; border-radius: 10px;">
        <div style="text-align: center; padding: 20px; background: linear-gradient(135deg, #0066FF, #00C6FF); border-radius: 10px;">
          <h1 style="margin: 0; color: #fff;">🔐 Password Reset</h1>
        </div>
        <div style="padding: 20px;">
          <p style="font-size: 16px;">Hello <strong>${user.fullName}</strong>,</p>
          <p style="font-size: 14px; color: #ccc;">You requested to reset your password. Here is your new temporary password:</p>
          <div style="background: #0f0f23; padding: 20px; border-radius: 8px; margin: 20px 0; text-align: center;">
            <p style="font-size: 24px; font-weight: bold; letter-spacing: 2px; color: #00C6FF;">${newPassword}</p>
          </div>
          <p style="font-size: 14px; color: #ccc;">Please use this password to log in to your account.</p>
          <p style="font-size: 14px; color: #ff4444; margin-top: 10px;">⚠️ For security reasons, we recommend changing this password after logging in.</p>
          <a href="${process.env.FRONTEND_URL}/login" style="display: inline-block; padding: 10px 20px; background: #0066FF; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px;">Login Now</a>
        </div>
        <div style="text-align: center; padding-top: 20px; border-top: 1px solid #333;">
          <p style="font-size: 12px; color: #666;">If you didn't request this password reset, please ignore this email or contact support.</p>
          <p style="font-size: 12px; color: #666;">FinPay - Secure Digital Banking</p>
        </div>
      </div>
    `;

    const emailResult = await sendEmail(
      user.email,
      'Password Reset - FinPay',
      emailHtml
    );

    if (!emailResult.success) {
      console.error('Failed to send password reset email:', emailResult.error);
      return errorResponse(res, 'Failed to send reset email. Please try again later.', 500);
    }

    successResponse(res, 'A new password has been sent to your email address');
  } catch (error) {
    console.error('Forgot password error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Reset password (user initiated with old password)
// @route   POST /api/auth/reset-password
// @access  Private
const resetPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return errorResponse(res, 'Current password and new password are required', 400);
    }

    if (newPassword.length < 6) {
      return errorResponse(res, 'New password must be at least 6 characters', 400);
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    // Verify current password
    const isPasswordValid = await user.comparePassword(currentPassword);
    if (!isPasswordValid) {
      return errorResponse(res, 'Current password is incorrect', 401);
    }

    // Update password
    user.password = newPassword;
    await user.save();

    successResponse(res, 'Password changed successfully');
  } catch (error) {
    console.error('Reset password error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

module.exports = {
  register,
  login,
  getProfile,
  updateProfile,
  changePassword,
  verifyPassword,
  forgotPassword,
  resetPassword,
};