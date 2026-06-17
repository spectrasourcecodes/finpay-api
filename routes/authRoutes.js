// Authentication routes
const express = require('express');
const { body } = require('express-validator');
const { register, login, getProfile, updateProfile, 
  changePassword, verifyPassword, resetPassword, forgotPassword } = 
require('../controllers/authController');
const { protect } = require('../middlewares/auth');

const router = express.Router();

// Validation rules for registration
const registerValidation = [
  body('fullName').notEmpty().withMessage('Full name is required').trim(),
  body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('phone').notEmpty().withMessage('Phone number is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
];

// Validation rules for login
const loginValidation = [
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required')
];

// Validation rules for forgot password
const forgotPasswordValidation = [
  body('email').isEmail().withMessage('Valid email is required')
];

// Validation rules for reset password
const resetPasswordValidation = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters')
];

// Public routes
router.post('/register', registerValidation, register);
router.post('/login', loginValidation, login);

// Protected routes
router.get('/profile', protect, getProfile);
router.put('/profile', protect, updateProfile);
router.put('/change-password', protect, changePassword);
router.post('/verify-password', protect, verifyPassword);

// password reset routes
router.post('/forgot-password', forgotPasswordValidation, forgotPassword); 
router.post('/reset-password', protect, resetPasswordValidation, resetPassword);

module.exports = router;