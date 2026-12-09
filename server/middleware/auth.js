require('dotenv').config();
const jwt = require('jsonwebtoken');
const { query } = require('../config/db');

const SECRET = process.env.JWT_SECRET;
const EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

// 签名：payload 带 ver（token_version），登出/改密码时 version++ 即可废掉所有旧 token
function sign(payload, version = 0) {
  return jwt.sign({ ...payload, ver: version }, SECRET, { expiresIn: EXPIRES_IN });
}

// 鉴权中间件：解析 token，挂载 req.user = { id, username, nickname, deptId }
async function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ code: 401, message: '未登录', data: null });
  }

  let payload;
  try {
    payload = jwt.verify(token, SECRET);
  } catch (e) {
    return res.status(401).json({ code: 401, message: 'token 无效或已过期', data: null });
  }

  // 查库确认用户仍然有效 + token_version 未被吊销
  const user = await query(
    'SELECT id, username, nickname, dept_id, status, token_version FROM sys_user WHERE id = ? AND deleted = 0',
    [payload.id],
  );
  if (!user.length || user[0].status === 0) {
    return res.status(401).json({ code: 401, message: '用户已被禁用或删除', data: null });
  }
  // version 不匹配 = token 已被登出或改密码吊销
  if (payload.ver !== user[0].token_version) {
    return res.status(401).json({ code: 401, message: 'token 已失效，请重新登录', data: null });
  }

  req.user = {
    id: user[0].id,
    username: user[0].username,
    nickname: user[0].nickname,
    deptId: user[0].dept_id,
  };
  next();
}

// 超级管理员（id=1）放行所有权限
const SUPER_ADMIN_ID = 1;

// 权限校验中间件：检查当前用户是否拥有某个 perms 字符串（如 'mes:workorder:list'）
// 用法：router.get('/workorder', auth, requirePerms('mes:workorder:list'), ...)
function requirePerms(perms) {
  return async function (req, res, next) {
    if (req.user.id === SUPER_ADMIN_ID) return next();

    const rows = await query(
      `SELECT rm.role_id, m.perms
       FROM sys_user_role ur
       JOIN sys_role_menu rm ON ur.role_id = rm.role_id
       JOIN sys_menu m ON rm.menu_id = m.id
       WHERE ur.user_id = ? AND m.perms = ? AND m.deleted = 0`,
      [req.user.id, perms],
    );

    if (!rows.length) {
      return res.status(403).json({ code: 403, message: `无权限: ${perms}`, data: null });
    }
    next();
  };
}

// 批量权限：任一通过即可
function requireAnyPerms(...permsList) {
  return async function (req, res, next) {
    if (req.user.id === SUPER_ADMIN_ID) return next();
    const rows = await query(
      `SELECT DISTINCT m.perms
       FROM sys_user_role ur
       JOIN sys_role_menu rm ON ur.role_id = rm.role_id
       JOIN sys_menu m ON rm.menu_id = m.id
       WHERE ur.user_id = ? AND m.perms IN (?) AND m.deleted = 0`,
      [req.user.id, permsList],
    );
    if (!rows.length) {
      return res.status(403).json({ code: 403, message: `无权限: ${permsList.join(' / ')}`, data: null });
    }
    next();
  };
}

module.exports = { sign, auth, requirePerms, requireAnyPerms, SUPER_ADMIN_ID };
