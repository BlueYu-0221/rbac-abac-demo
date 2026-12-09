const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/reportController');
const { auth, requirePerms } = require('../middleware/auth');

router.use(auth);

router.get('/page', requirePerms('mes:report:list'), ctrl.page);
router.post('/', requirePerms('mes:report:add'), ctrl.create);
router.post('/:id/audit', requirePerms('mes:report:audit'), ctrl.audit);
router.delete('/:id', requirePerms('mes:report:delete'), ctrl.remove);

module.exports = router;
