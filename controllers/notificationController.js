const Notification = require('../models/Notification');
const { successResponse, errorResponse } = require('../utils/response');

// @desc    Get user notifications
// @route   GET /api/notifications
// @access  Private
const getNotifications = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;
    const unreadOnly = req.query.unread === 'true';

    let query = { user: req.user.id };
    if (unreadOnly) {
      query.isRead = false;
    }

    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Notification.countDocuments(query);
    const unreadCount = await Notification.countDocuments({ user: req.user.id, isRead: false });

    successResponse(res, 'Notifications retrieved', {
      notifications,
      unreadCount,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      totalNotifications: total,
    });
  } catch (error) {
    console.error('Get notifications error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Mark notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private
const markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findOne({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!notification) {
      return errorResponse(res, 'Notification not found', 404);
    }

    notification.isRead = true;
    notification.readAt = Date.now();
    await notification.save();

    successResponse(res, 'Notification marked as read');
  } catch (error) {
    console.error('Mark as read error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Mark all notifications as read
// @route   PUT /api/notifications/read-all
// @access  Private
const markAllAsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { user: req.user.id, isRead: false },
      { isRead: true, readAt: Date.now() }
    );

    successResponse(res, 'All notifications marked as read');
  } catch (error) {
    console.error('Mark all as read error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Delete notification
// @route   DELETE /api/notifications/:id
// @access  Private
const deleteNotification = async (req, res) => {
  try {
    const notification = await Notification.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!notification) {
      return errorResponse(res, 'Notification not found', 404);
    }

    successResponse(res, 'Notification deleted');
  } catch (error) {
    console.error('Delete notification error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Get notification settings
// @route   GET /api/notifications/settings
// @access  Private
const getNotificationSettings = async (req, res) => {
  try {
    // You can store settings in User model or separate Settings model
    const settings = {
      emailNotifications: true,
      pushNotifications: true,
      transactionAlerts: true,
      securityAlerts: true,
      promotionalEmails: false,
    };
    successResponse(res, 'Notification settings retrieved', settings);
  } catch (error) {
    console.error('Get notification settings error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// @desc    Update notification settings
// @route   PUT /api/notifications/settings
// @access  Private
const updateNotificationSettings = async (req, res) => {
  try {
    const { emailNotifications, pushNotifications, transactionAlerts, securityAlerts, promotionalEmails } = req.body;
    
    // Update user's notification settings (add to User model if needed)
    // For now, just return success
    successResponse(res, 'Notification settings updated', {
      emailNotifications,
      pushNotifications,
      transactionAlerts,
      securityAlerts,
      promotionalEmails,
    });
  } catch (error) {
    console.error('Update notification settings error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// Admin: Get all notifications (for admin panel)
// @desc    Get all notifications (admin)
// @route   GET /api/admin/notifications
// @access  Private/Admin
const getAllNotifications = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const notifications = await Notification.find()
      .populate('user', 'fullName email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Notification.countDocuments();
    const unreadCount = await Notification.countDocuments({ isRead: false });

    successResponse(res, 'All notifications retrieved', {
      notifications,
      unreadCount,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
      totalNotifications: total,
    });
  } catch (error) {
    console.error('Get all notifications error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

// Admin: Send notification to all users
// @desc   Send bulk notification
// @route   POST /api/admin/notifications/bulk
// @access  Private/Admin
const sendBulkNotification = async (req, res) => {
  try {
    const { title, message, type, category } = req.body;
    const User = require('../models/User');
    const { createNotification } = require('../utils/notificationHelper');

    const users = await User.find({ isFrozen: false });
    let sentCount = 0;

    for (const user of users) {
      await createNotification({
        userId: user._id,
        type: type || 'system',
        category: category || 'info',
        title,
        message,
        sendEmail: true,
      });
      sentCount++;
    }

    successResponse(res, `Notification sent to ${sentCount} users`, { sentCount });
  } catch (error) {
    console.error('Send bulk notification error:', error);
    errorResponse(res, 'Server error', 500);
  }
};

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  getNotificationSettings,
  updateNotificationSettings,
  getAllNotifications,
  sendBulkNotification,
};