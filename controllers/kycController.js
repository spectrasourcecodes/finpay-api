// KYC controller - handles document submission and verification
const Kyc = require('../models/Kyc');
const User = require('../models/User');
const { successResponse, errorResponse } = require('../utils/response');

// @desc    Submit KYC documents
// @route   POST /api/kyc/submit
// @access  Private
const submitKyc = async (req, res) => {
  try {
    // Check if user already submitted KYC
    const existingKyc = await Kyc.findOne({ user: req.user.id });
    if (existingKyc) {
      return errorResponse(res, 'KYC already submitted. Status: ' + existingKyc.status, 400);
    }

    // Check if all required files are uploaded
    if (!req.files || !req.files.passportPhoto || !req.files.nationalId) {
      return errorResponse(res, 'Passport photo and National ID are required', 400);
    }

    // Create KYC record
    const kyc = await Kyc.create({
      user: req.user.id,
      passportPhoto: req.files.passportPhoto[0].path,
      nationalId: req.files.nationalId[0].path,
      driverLicense: req.files.driverLicense ? req.files.driverLicense[0].path : '',
      ninSlip: req.files.ninSlip ? req.files.ninSlip[0].path : '',
      status: 'pending'
    });

    successResponse(res, 'KYC documents submitted successfully', { kyc }, 201);
  } catch (error) {
    console.error('Submit KYC error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Get KYC status
// @route   GET /api/kyc/status
// @access  Private
const getKycStatus = async (req, res) => {
  try {
    const kyc = await Kyc.findOne({ user: req.user.id });
    
    if (!kyc) {
      return successResponse(res, 'No KYC submission found', { status: 'not_submitted' });
    }

    successResponse(res, 'KYC status retrieved', {
      status: kyc.status,
      submittedAt: kyc.submittedAt,
      rejectionReason: kyc.rejectionReason
    });
  } catch (error) {
    console.error('Get KYC status error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Get KYC details (admin)
// @route   GET /api/kyc/:userId
// @access  Private/Admin
const getKycDetails = async (req, res) => {
  try {
    const kyc = await Kyc.findOne({ user: req.params.userId }).populate('user', 'fullName email phone');
    
    if (!kyc) {
      return errorResponse(res, 'KYC not found', 404);
    }

    successResponse(res, 'KYC details retrieved', { kyc });
  } catch (error) {
    console.error('Get KYC details error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Approve KYC (admin)
// @route   PUT /api/kyc/approve/:userId
// @access  Private/Admin
const approveKyc = async (req, res) => {
  try {
    const kyc = await Kyc.findOne({ user: req.params.userId });
    
    if (!kyc) {
      return errorResponse(res, 'KYC not found', 404);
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

// @desc    Reject KYC (admin)
// @route   PUT /api/kyc/reject/:userId
// @access  Private/Admin
const rejectKyc = async (req, res) => {
  try {
    const { reason } = req.body;
    const kyc = await Kyc.findOne({ user: req.params.userId });
    
    if (!kyc) {
      return errorResponse(res, 'KYC not found', 404);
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

module.exports = {
  submitKyc,
  getKycStatus,
  getKycDetails,
  approveKyc,
  rejectKyc,
};