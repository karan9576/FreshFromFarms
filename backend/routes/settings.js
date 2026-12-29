const express = require('express');
const router = express.Router();
const { getSettings } = require('../controllers/settingsController');
const { publicRateLimiter } = require('../middleware/rateLimiter');

router.get('/', publicRateLimiter, getSettings);

module.exports = router;
