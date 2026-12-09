const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/authController');
const { auth } = require('../middleware/auth');

// 登录不需要鉴权
router.post('/login', ctrl.login);
router.post('/logout', auth, ctrl.logout);
router.get('/profile', auth, ctrl.profile);

module.exports = router;
