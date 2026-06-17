const Notification = require('../models/Notification');
const User = require('../models/User');
const { sendEmail, emailTemplates } = require('./emailService');

// Create notification and send email
const createNotification = async ({
  userId,
  type,
  category,
  title,
  message,
  data = {},
  sendEmail: sendEmailFlag = true,
}) => {
  try {
    // Create notification in database
    const notification = new Notification({
      user: userId,
      type,
      category,
      title,
      message,
      data,
    });
    await notification.save();

    // Send email if flag is true
    if (sendEmailFlag) {
      const user = await User.findById(userId);
      if (user && user.email) {
        let emailHtml;
        let emailSubject = title;

        // Choose email template based on category
        if (category === 'credit') {
          emailHtml = emailTemplates.creditAlert(
            user.fullName,
            data.amount,
            data.balance,
            data.reference,
            message
          );
        } else if (category === 'debit') {
          emailHtml = emailTemplates.debitAlert(
            user.fullName,
            data.amount,
            data.balance,
            data.reference,
            message
          );
        } else if (type === 'kyc') {
          emailHtml = emailTemplates.kycStatus(
            user.fullName,
            data.status || 'Updated',
            message
          );
        } else {
          // Default email template
          emailHtml = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #1a1a2e; color: #fff; border-radius: 10px;">
              <div style="text-align: center; padding: 20px; background: linear-gradient(135deg, #0066FF, #00C6FF); border-radius: 10px;">
                <h1 style="margin: 0; color: #fff;">${title}</h1>
              </div>
              <div style="padding: 20px;">
                <p style="font-size: 16px;">Hello <strong>${user.fullName}</strong>,</p>
                <p style="font-size: 14px; color: #ccc;">${message}</p>
              </div>
              <div style="text-align: center; padding-top: 20px; border-top: 1px solid #333;">
                <p style="font-size: 12px; color: #666;">FinPay - Secure Digital Banking</p>
              </div>
            </div>
          `;
        }

        await sendEmail(user.email, emailSubject, emailHtml);
        notification.emailSent = true;
        await notification.save();
      }
    }

    return notification;
  } catch (error) {
    console.error('Create notification error:', error);
    return null;
  }
};

// Credit Alert Notification
const sendCreditAlert = async (userId, amount, balance, reference, description) => {
  return await createNotification({
    userId,
    type: 'transaction',
    category: 'credit',
    title: 'Credit Alert',
    message: `₦${amount.toLocaleString()} has been credited to your account.`,
    data: {
      amount,
      balance,
      reference,
      description,
    },
    sendEmail: true,
  });
};

// Debit Alert Notification
const sendDebitAlert = async (userId, amount, balance, reference, description) => {
  return await createNotification({
    userId,
    type: 'transaction',
    category: 'debit',
    title: 'Debit Alert',
    message: `₦${amount.toLocaleString()} has been debited from your account.`,
    data: {
      amount,
      balance,
      reference,
      description,
    },
    sendEmail: true,
  });
};

// KYC Notification
const sendKycNotification = async (userId, status, message) => {
  return await createNotification({
    userId,
    type: 'kyc',
    category: status === 'approved' ? 'success' : 'warning',
    title: `KYC ${status.charAt(0).toUpperCase() + status.slice(1)}`,
    message,
    data: { status },
    sendEmail: true,
  });
};

// Welcome Notification
const triggerWelcomeNotification = async (userId, fullName, email) => {
  const notification = await createNotification({
    userId,
    type: 'system',
    category: 'info',
    title: 'Welcome to FinPay! 🎉',
    message: 'Thank you for joining FinPay. Start your premium banking journey today!',
    data: { welcome: true },
    sendEmail: true,
  });

  // Send welcome email
  const welcomeHtml = emailTemplates.welcome(fullName);
  await sendEmail(email, 'Welcome to FinPay!', welcomeHtml);
  
  return notification;
};

// Admin Notification
const sendAdminNotification = async (adminId, title, message, data = {}) => {
  return await createNotification({
    userId: adminId,
    type: 'system',
    category: 'info',
    title,
    message,
    data,
    sendEmail: true,
  });
};

module.exports = {
  createNotification,
  sendCreditAlert,
  sendDebitAlert,
  sendKycNotification,
  triggerWelcomeNotification,
  sendAdminNotification,
};