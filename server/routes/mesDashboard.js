const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/mesDashboardController');
const { auth, requirePerms } = require('../middleware/auth');

router.use(auth);
router.use(requirePerms('mes:dashboard:view'));

router.get('/overview', ctrl.overview);
router.get('/workshop-output', ctrl.workshopOutput);
router.get('/trend', ctrl.trend);
router.get('/report-status', ctrl.reportStatus);
router.get('/low-stock', ctrl.lowStock);

module.exports = router;
