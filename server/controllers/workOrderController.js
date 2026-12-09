const svc = require('../service/workOrderService');
const { ok } = require('../utils/response');

async function page(req, res, next) {
  try {
    const { page, pageSize, keyword, deptId } = req.query;
    const data = await svc.page(req.user, { page, pageSize, keyword, deptId });
    return ok(res, data);
  } catch (e) { next(e); }
}

async function getById(req, res, next) {
  try { return ok(res, await svc.getById(req.user, Number(req.params.id))); } catch (e) { next(e); }
}

async function create(req, res, next) {
  try {
    const b = req.body || {};
    const id = await svc.create(req.user, {
      orderNo: b.orderNo,
      productName: b.productName,
      deptId: b.deptId,
    });
    return ok(res, { id }, '创建成功');
  } catch (e) { next(e); }
}

async function update(req, res, next) {
  try {
    const b = req.body || {};
    await svc.update(req.user, Number(req.params.id), {
      orderNo: b.orderNo, productName: b.productName, deptId: b.deptId,
    });
    return ok(res, null, '更新成功');
  } catch (e) { next(e); }
}

async function remove(req, res, next) {
  try { await svc.remove(req.user, Number(req.params.id)); return ok(res, null, '删除成功'); } catch (e) { next(e); }
}

module.exports = { page, getById, create, update, remove };
