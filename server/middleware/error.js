const { fail, BizError } = require('../utils/response');

// 全局错误处理：把 BizError 转为业务响应，其余 500
function errorHandler(err, req, res, next) {
  console.error('[ERROR]', err);

  if (err instanceof BizError) {
    return fail(res, err.message, err.code, err.code >= 400 && err.code < 600 ? err.code : 400);
  }

  // MySQL 唯一约束冲突
  if (err.code === 'ER_DUP_ENTRY') {
    return fail(res, '数据重复，可能是唯一约束冲突', 400, 400);
  }

  // MySQL 锁等待超时 / 死锁 —— 前端拿到 409 可以直接重试
  if (err.code === 'ER_LOCK_WAIT_TIMEOUT') {
    return fail(res, '操作繁忙，请稍后重试', 409, 409);
  }
  if (err.code === 'ER_LOCK_DEADLOCK') {
    return fail(res, '操作冲突，请重试', 409, 409);
  }

  return fail(res, err.message || '服务器内部错误', 500, 500);
}

// 404
function notFound(req, res) {
  fail(res, `接口不存在: ${req.method} ${req.path}`, 404, 404);
}

module.exports = { errorHandler, notFound };
