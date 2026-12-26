const express = require('express');
const router = express.Router();
const { getOffer } = require('../controllers/couponController');
const { publicRateLimiter } = require('../middleware/rateLimiter');

router.get('/offer', publicRateLimiter, getOffer);

module.exports = router;
