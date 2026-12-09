const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/workOrderController');
const { auth, requirePerms } = require('../middleware/auth');

router.use(auth);

router.get('/page', requirePerms('sys:workorder:list'), ctrl.page);
router.get('/:id', requirePerms('sys:workorder:list'), ctrl.getById);
router.post('/', requirePerms('sys:workorder:add'), ctrl.create);
router.put('/:id', requirePerms('sys:workorder:edit'), ctrl.update);
router.delete('/:id', requirePerms('sys:workorder:delete'), ctrl.remove);

module.exports = router;
