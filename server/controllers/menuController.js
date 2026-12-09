const svc = require('../service/menuService');
const { ok } = require('../utils/response');

async function tree(req, res, next) {
  try { return ok(res, await svc.tree()); } catch (e) { next(e); }
}
async function list(req, res, next) {
  try { return ok(res, await svc.list()); } catch (e) { next(e); }
}
async function getById(req, res, next) {
  try { return ok(res, await svc.getById(Number(req.params.id))); } catch (e) { next(e); }
}
async function create(req, res, next) {
  try {
    const b = req.body || {};
    const id = await svc.create({
      parentId: b.parentId, menuName: b.menuName, menuType: b.menuType,
      perms: b.perms, path: b.path, component: b.component, icon: b.icon,
      sort: b.sort, status: b.status,
    });
    return ok(res, { id }, '创建成功');
  } catch (e) { next(e); }
}
async function update(req, res, next) {
  try {
    const b = req.body || {};
    await svc.update(Number(req.params.id), {
      parentId: b.parentId, menuName: b.menuName, menuType: b.menuType,
      perms: b.perms, path: b.path, component: b.component, icon: b.icon,
      sort: b.sort, status: b.status,
    });
    return ok(res, null, '更新成功');
  } catch (e) { next(e); }
}
async function remove(req, res, next) {
  try { await svc.remove(Number(req.params.id)); return ok(res, null, '删除成功'); } catch (e) { next(e); }
}

module.exports = { tree, list, getById, create, update, remove };
