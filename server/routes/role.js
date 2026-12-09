const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/roleController');
const { auth, requirePerms } = require('../middleware/auth');

router.use(auth);

router.get('/list', requirePerms('sys:role:list'), ctrl.list);
router.get('/page', requirePerms('sys:role:list'), ctrl.page);
router.get('/:id', requirePerms('sys:role:list'), ctrl.getById);
router.post('/', requirePerms('sys:role:add'), ctrl.create);
router.put('/:id', requirePerms('sys:role:edit'), ctrl.update);
router.delete('/:id', requirePerms('sys:role:delete'), ctrl.remove);

module.exports = router;
