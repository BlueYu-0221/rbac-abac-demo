const svc = require('../service/materialService');
const { ok } = require('../utils/response');

async function page(req, res, next) {
  try {
    const { page, pageSize, keyword, category, status } = req.query;
    return ok(res, await svc.page({ page, pageSize, keyword, category, status }));
  } catch (e) { next(e); }
}

async function getById(req, res, next) {
  try { return ok(res, await svc.getById(Number(req.params.id))); } catch (e) { next(e); }
}

async function create(req, res, next) {
  try {
    const b = req.body || {};
    const id = await svc.create(req.user, {
      materialCode: b.materialCode,
      materialName: b.materialName,
      spec: b.spec,
      unit: b.unit,
      category: b.category,
      stockQty: b.stockQty,
      safetyStock: b.safetyStock,
      status: b.status,
    });
    return ok(res, { id }, '创建成功');
  } catch (e) { next(e); }
}

async function update(req, res, next) {
  try {
    const b = req.body || {};
    await svc.update(Number(req.params.id), {
      materialCode: b.materialCode,
      materialName: b.materialName,
      spec: b.spec,
      unit: b.unit,
      category: b.category,
      stockQty: b.stockQty,
      safetyStock: b.safetyStock,
      status: b.status,
    });
    return ok(res, null, '更新成功');
  } catch (e) { next(e); }
}

async function remove(req, res, next) {
  try { await svc.remove(Number(req.params.id)); return ok(res, null, '删除成功'); } catch (e) { next(e); }
}

module.exports = { page, getById, create, update, remove };
