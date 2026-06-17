// Generate unique transaction reference
const { v4: uuidv4 } = require('uuid');

const generateReference = (prefix = 'TXN') => {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 1000000);
  return `${prefix}-${timestamp}-${random}`;
};

const generatePaymentReference = () => {
  return `PAY-${uuidv4()}`;
};

module.exports = { generateReference, generatePaymentReference };