const svc = require('../service/roleService');
const { ok } = require('../utils/response');

async function list(req, res, next) {
  try { return ok(res, await svc.list()); } catch (e) { next(e); }
}
async function page(req, res, next) {
  try {
    const { page, pageSize, keyword } = req.query;
    return ok(res, await svc.page({ page, pageSize, keyword }));
  } catch (e) { next(e); }
}
async function getById(req, res, next) {
  try { return ok(res, await svc.getById(Number(req.params.id))); } catch (e) { next(e); }
}
async function create(req, res, next) {
  try {
    const b = req.body || {};
    const id = await svc.create({
      roleName: b.roleName, roleCode: b.roleCode, dataScope: b.dataScope,
      status: b.status, menuIds: b.menuIds, deptIds: b.deptIds,
    });
    return ok(res, { id }, '创建成功');
  } catch (e) { next(e); }
}
async function update(req, res, next) {
  try {
    const b = req.body || {};
    await svc.update(Number(req.params.id), {
      roleName: b.roleName, roleCode: b.roleCode, dataScope: b.dataScope,
      status: b.status, menuIds: b.menuIds, deptIds: b.deptIds,
    });
    return ok(res, null, '更新成功');
  } catch (e) { next(e); }
}
async function remove(req, res, next) {
  try { await svc.remove(Number(req.params.id)); return ok(res, null, '删除成功'); } catch (e) { next(e); }
}

module.exports = { list, page, getById, create, update, remove };
