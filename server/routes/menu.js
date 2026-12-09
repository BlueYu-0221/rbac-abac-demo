const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/menuController');
const { auth, requirePerms } = require('../middleware/auth');

router.use(auth);

router.get('/tree', ctrl.tree); // 所有登录用户可见菜单树
router.get('/list', ctrl.list);
router.get('/:id', ctrl.getById);
router.post('/', requirePerms('sys:menu:add'), ctrl.create);
router.put('/:id', requirePerms('sys:menu:edit'), ctrl.update);
router.delete('/:id', requirePerms('sys:menu:delete'), ctrl.remove);

module.exports = router;
