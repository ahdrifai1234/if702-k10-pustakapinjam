const express = require('express');
const rateLimit = require('express-rate-limit');
const controller = require('./auth.controller');
const { authenticate } = require('../../middlewares/auth');

const router = express.Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Terlalu banyak percobaan login. Coba lagi 15 menit lagi.', errors: [] },
});

router.post('/register', controller.register);
router.post('/login', loginLimiter, controller.login);
router.post('/logout', authenticate, controller.logout);
router.get('/me', authenticate, controller.me);

module.exports = router;
