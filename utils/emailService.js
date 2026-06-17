// backend/src/utils/emailService.js
const nodemailer = require('nodemailer');

// Validate email configuration
const validateEmailConfig = () => {
  const required = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS'];
  const missing = required.filter(key => !process.env[key]);
  
  if (missing.length > 0) {
    console.error('❌ Missing email configuration:', missing.join(', '));
    return false;
  }
  
  console.log('✅ Email configuration loaded');
  console.log('📧 SMTP Host:', process.env.SMTP_HOST);
  console.log('📧 SMTP User:', process.env.SMTP_USER);
  console.log('📧 SMTP Port:', process.env.SMTP_PORT);
  
  return true;
};

// Configure email transporter
const createTransporter = () => {
  // For Gmail
  if (process.env.SMTP_HOST === 'smtp.gmail.com') {
    return nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  
  // For other SMTP providers
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT),
    secure: process.env.SMTP_PORT === '465',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
};

let transporter = null;

const getTransporter = () => {
  if (!transporter) {
    if (!validateEmailConfig()) {
      return null;
    }
    transporter = createTransporter();
  }
  return transporter;
};

// Send email with proper headers
const sendEmail = async (to, subject, html, text = null) => {
  try {
    const transporterInstance = getTransporter();
    
    if (!transporterInstance) {
      console.error('❌ Email transporter not configured');
      return { success: false, error: 'Email service not configured' };
    }
    
    // Verify connection
    await transporterInstance.verify();
    
    // Ensure html is a string before calling replace
    const htmlContent = html || '';
    const textContent = text || (typeof htmlContent === 'string' ? htmlContent.replace(/<[^>]*>/g, '') : '');
    
    const mailOptions = {
      from: `"FinPay" <${process.env.SMTP_USER}>`,
      to,
      subject,
      text: textContent,
      html: htmlContent,
      // IMPORTANT: Headers to help with deliverability and avoid spam
      headers: {
        'X-Priority': '3',                      // Normal priority (1 = highest, 3 = normal, 5 = lowest)
        'X-Mailer': 'FinPay Mailer',            // Identifies your app
        'X-Auto-Response-Suppress': 'All',      // Prevents auto-replies
        'X-Transaction-ID': Date.now().toString(), // Unique transaction ID
        'Message-ID': `<${Date.now()}.${Math.random().toString(36)}@finpay.com>`, // Unique message ID
      },
    };

    const info = await transporterInstance.sendMail(mailOptions);
    console.log('✅ Email sent:', info.messageId);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('❌ Email send error:', error.message);
    return { success: false, error: error.message };
  }
};

// Test email configuration
const testEmailConfig = async () => {
  console.log('📧 Testing email configuration...');
  
  const transporterInstance = getTransporter();
  if (!transporterInstance) {
    console.error('❌ Email transporter not available');
    return false;
  }
  
  try {
    await transporterInstance.verify();
    console.log('✅ Email configuration is valid');
    return true;
  } catch (error) {
    console.error('❌ Email configuration invalid:', error.message);
    return false;
  }
};

// Email Templates
const emailTemplates = {
  // Credit Alert
  creditAlert: (userName, amount, balance, reference, description) => `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #1a1a2e; color: #fff; border-radius: 10px;">
      <div style="text-align: center; padding: 20px; background: linear-gradient(135deg, #0066FF, #00C6FF); border-radius: 10px;">
        <h1 style="margin: 0; color: #fff;">💰 Credit Alert</h1>
      </div>
      <div style="padding: 20px;">
        <p style="font-size: 16px;">Hello <strong>${userName}</strong>,</p>
        <p style="font-size: 14px; color: #ccc;">A credit has been made to your account.</p>
        <div style="background: #0f0f23; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 5px 0;"><strong>Amount:</strong> ₦${amount.toLocaleString()}</p>
          <p style="margin: 5px 0;"><strong>Balance:</strong> ₦${balance.toLocaleString()}</p>
          <p style="margin: 5px 0;"><strong>Reference:</strong> ${reference}</p>
          <p style="margin: 5px 0;"><strong>Description:</strong> ${description}</p>
        </div>
        <p style="font-size: 12px; color: #888; text-align: center;">If you didn't authorize this transaction, please contact support immediately.</p>
      </div>
      <div style="text-align: center; padding-top: 20px; border-top: 1px solid #333;">
        <p style="font-size: 12px; color: #666;">FinPay - Secure Digital Banking</p>
      </div>
    </div>
  `,

  // Debit Alert
  debitAlert: (userName, amount, balance, reference, description) => `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #1a1a2e; color: #fff; border-radius: 10px;">
      <div style="text-align: center; padding: 20px; background: linear-gradient(135deg, #ff4444, #cc0000); border-radius: 10px;">
        <h1 style="margin: 0; color: #fff;">💸 Debit Alert</h1>
      </div>
      <div style="padding: 20px;">
        <p style="font-size: 16px;">Hello <strong>${userName}</strong>,</p>
        <p style="font-size: 14px; color: #ccc;">A debit has been made from your account.</p>
        <div style="background: #0f0f23; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 5px 0;"><strong>Amount:</strong> ₦${amount.toLocaleString()}</p>
          <p style="margin: 5px 0;"><strong>Balance:</strong> ₦${balance.toLocaleString()}</p>
          <p style="margin: 5px 0;"><strong>Reference:</strong> ${reference}</p>
          <p style="margin: 5px 0;"><strong>Description:</strong> ${description}</p>
        </div>
        <p style="font-size: 12px; color: #888; text-align: center;">If you didn't authorize this transaction, please contact support immediately.</p>
      </div>
      <div style="text-align: center; padding-top: 20px; border-top: 1px solid #333;">
        <p style="font-size: 12px; color: #666;">FinPay - Secure Digital Banking</p>
      </div>
    </div>
  `,

  // KYC Status
  kycStatus: (userName, status, message) => `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #1a1a2e; color: #fff; border-radius: 10px;">
      <div style="text-align: center; padding: 20px; background: linear-gradient(135deg, #6366f1, #4f46e5); border-radius: 10px;">
        <h1 style="margin: 0; color: #fff;">📋 KYC ${status}</h1>
      </div>
      <div style="padding: 20px;">
        <p style="font-size: 16px;">Hello <strong>${userName}</strong>,</p>
        <p style="font-size: 14px; color: #ccc;">${message}</p>
      </div>
      <div style="text-align: center; padding-top: 20px; border-top: 1px solid #333;">
        <p style="font-size: 12px; color: #666;">FinPay - Secure Digital Banking</p>
      </div>
    </div>
  `,

  // Welcome Email
  welcome: (userName) => `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background: #1a1a2e; color: #fff; border-radius: 10px;">
      <div style="text-align: center; padding: 20px; background: linear-gradient(135deg, #0066FF, #00C6FF); border-radius: 10px;">
        <h1 style="margin: 0; color: #fff;">🎉 Welcome to FinPay!</h1>
      </div>
      <div style="padding: 20px;">
        <p style="font-size: 16px;">Hello <strong>${userName}</strong>,</p>
        <p style="font-size: 14px; color: #ccc;">Thank you for joining FinPay! We're excited to have you on board.</p>
        <p style="font-size: 14px; color: #ccc;">Get started with your account and experience premium digital banking.</p>
        <a href="${process.env.FRONTEND_URL}/dashboard" style="display: inline-block; padding: 10px 20px; background: #0066FF; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px;">Go to Dashboard</a>
      </div>
      <div style="text-align: center; padding-top: 20px; border-top: 1px solid #333;">
        <p style="font-size: 12px; color: #666;">FinPay - Secure Digital Banking</p>
      </div>
    </div>
  `,
};

module.exports = { sendEmail, emailTemplates, testEmailConfig };