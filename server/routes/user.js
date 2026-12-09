const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/userController');
const { auth, requirePerms } = require('../middleware/auth');

router.use(auth);

router.get('/page', requirePerms('sys:user:list'), ctrl.page);
router.get('/:id', requirePerms('sys:user:list'), ctrl.getById);
router.post('/', requirePerms('sys:user:add'), ctrl.create);
router.put('/:id', requirePerms('sys:user:edit'), ctrl.update);
router.delete('/:id', requirePerms('sys:user:delete'), ctrl.remove);
router.put('/:id/reset-password', requirePerms('sys:user:edit'), ctrl.resetPassword);

module.exports = router;
