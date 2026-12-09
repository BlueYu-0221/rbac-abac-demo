const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/deptController');
const { auth, requirePerms } = require('../middleware/auth');

router.use(auth);

router.get('/tree', ctrl.tree);
router.get('/list', ctrl.list);
router.get('/:id', ctrl.getById);
router.post('/', requirePerms('sys:dept:add'), ctrl.create);
router.put('/:id', requirePerms('sys:dept:edit'), ctrl.update);
router.delete('/:id', requirePerms('sys:dept:delete'), ctrl.remove);

module.exports = router;
