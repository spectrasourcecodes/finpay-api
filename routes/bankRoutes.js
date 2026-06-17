// Bank routes
const express = require('express');
const { protect } = require('../middlewares/auth');
const { getBanks, getBankByCode } = require('../controllers/bankController');

const router = express.Router();

// All routes require authentication
router.use(protect);

router.get('/', getBanks);
router.get('/:code', getBankByCode);

module.exports = router;