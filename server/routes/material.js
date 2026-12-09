const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/materialController');
const { auth, requirePerms } = require('../middleware/auth');

router.use(auth);

router.get('/page', requirePerms('mes:material:list'), ctrl.page);
router.get('/:id', requirePerms('mes:material:list'), ctrl.getById);
router.post('/', requirePerms('mes:material:add'), ctrl.create);
router.put('/:id', requirePerms('mes:material:edit'), ctrl.update);
router.delete('/:id', requirePerms('mes:material:delete'), ctrl.remove);

module.exports = router;
