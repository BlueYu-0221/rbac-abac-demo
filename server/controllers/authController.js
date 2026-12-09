const authService = require('../service/authService');
const { ok } = require('../utils/response');

async function login(req, res, next) {
  try {
    const { username, password } = req.body || {};
    const result = await authService.login({ username, password });
    return ok(res, result, '登录成功');
  } catch (e) {
    next(e);
  }
}

async function profile(req, res, next) {
  try {
    const data = await authService.getUserProfile(req.user.id);
    return ok(res, data);
  } catch (e) {
    next(e);
  }
}

async function logout(req, res, next) {
  try {
    await authService.logout(req.user.id);
    return ok(res, null, '已退出');
  } catch (e) {
    next(e);
  }
}

module.exports = { login, profile, logout };
