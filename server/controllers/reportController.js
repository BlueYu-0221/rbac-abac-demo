const svc = require('../service/reportService');
const { ok } = require('../utils/response');

async function page(req, res, next) {
  try {
    const { page, pageSize, keyword, status, deptId } = req.query;
    return ok(res, await svc.page(req.user, { page, pageSize, keyword, status, deptId }));
  } catch (e) { next(e); }
}

async function create(req, res, next) {
  try {
    const b = req.body || {};
    const data = await svc.create(req.user, {
      workOrderId: b.workOrderId,
      reportQty: b.reportQty,
      qualifiedQty: b.qualifiedQty,
      defectQty: b.defectQty,
      reportDate: b.reportDate,
      remark: b.remark,
    });
    return ok(res, data, '报工成功');
  } catch (e) { next(e); }
}

async function audit(req, res, next) {
  try {
    const b = req.body || {};
    await svc.audit(req.user, Number(req.params.id), {
      status: b.status,
      remark: b.remark,
    });
    return ok(res, null, '审核完成');
  } catch (e) { next(e); }
}

async function remove(req, res, next) {
  try { await svc.remove(req.user, Number(req.params.id)); return ok(res, null, '删除成功'); } catch (e) { next(e); }
}

module.exports = { page, create, audit, remove };
