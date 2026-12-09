const svc = require('../service/userService');
const { ok } = require('../utils/response');

async function page(req, res, next) {
  try {
    const { page, pageSize, keyword, status } = req.query;
    const data = await svc.page({ page, pageSize, keyword, status });
    return ok(res, data);
  } catch (e) { next(e); }
}

async function getById(req, res, next) {
  try {
    const data = await svc.getById(Number(req.params.id));
    return ok(res, data);
  } catch (e) { next(e); }
}

async function create(req, res, next) {
  try {
    const b = req.body || {};
    const id = await svc.create({
      username: b.username,
      password: b.password,
      nickname: b.nickname,
      deptId: b.deptId,
      email: b.email,
      phone: b.phone,
      status: b.status,
      roleIds: b.roleIds,
    });
    return ok(res, { id }, '创建成功');
  } catch (e) { next(e); }
}

async function update(req, res, next) {
  try {
    const b = req.body || {};
    await svc.update(Number(req.params.id), {
      nickname: b.nickname,
      deptId: b.deptId,
      email: b.email,
      phone: b.phone,
      status: b.status,
      roleIds: b.roleIds,
    });
    return ok(res, null, '更新成功');
  } catch (e) { next(e); }
}

async function remove(req, res, next) {
  try {
    await svc.remove(Number(req.params.id));
    return ok(res, null, '删除成功');
  } catch (e) { next(e); }
}

async function resetPassword(req, res, next) {
  try {
    const { newPassword } = req.body || {};
    await svc.resetPassword(Number(req.params.id), newPassword);
    return ok(res, null, '密码已重置');
  } catch (e) { next(e); }
}

module.exports = { page, getById, create, update, remove, resetPassword };
