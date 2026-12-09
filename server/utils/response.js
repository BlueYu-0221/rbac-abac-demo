// 统一响应格式 { code, message, data }
function ok(res, data = null, message = 'ok') {
  return res.status(200).json({ code: 0, message, data });
}

function fail(res, message = 'error', code = 500, httpStatus = 500) {
  return res.status(httpStatus).json({ code, message, data: null });
}

// 业务异常类，用于 service 层向上抛
class BizError extends Error {
  constructor(message, code = 400) {
    super(message);
    this.code = code;
  }
}

module.exports = { ok, fail, BizError };
