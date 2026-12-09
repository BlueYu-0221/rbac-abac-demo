const bcrypt = require('bcryptjs');
const { query } = require('../config/db');
const { sign } = require('../middleware/auth');
const { BizError } = require('../utils/response');

async function login({ username, password }) {
  const uname = (username || '').toString().trim();
  const pwd = (password || '').toString();

  if (!uname || !pwd) throw new BizError('账号和密码不能为空', 400);

  const users = await query(
    'SELECT * FROM sys_user WHERE username = ? AND deleted = 0 LIMIT 1',
    [uname],
  );
  const user = users[0];
  if (!user) throw new BizError('账号或密码错误', 401);
  if (user.status === 0) throw new BizError('账号已被禁用', 403);

  const ok = await bcrypt.compare(pwd, user.password);
  if (!ok) throw new BizError('账号或密码错误', 401);

  // 更新登录时间
  await query('UPDATE sys_user SET update_time = NOW() WHERE id = ?', [user.id]);

  const token = sign(
    { id: user.id, username: user.username, nickname: user.nickname },
    Number(user.token_version || 0),
  );

  return {
    token,
    user: {
      id: user.id,
      username: user.username,
      nickname: user.nickname,
      deptId: user.dept_id,
      email: user.email,
      phone: user.phone,
    },
  };
}

// 获取当前用户的角色 + perms 列表 + 菜单树
async function getUserProfile(userId) {
  const users = await query(
    'SELECT id, username, nickname, dept_id, email, phone, status FROM sys_user WHERE id = ? AND deleted = 0',
    [userId],
  );
  const user = users[0];
  if (!user) throw new BizError('用户不存在', 404);

  const roles = await query(
    `SELECT r.id, r.role_name, r.role_code, r.data_scope
     FROM sys_user_role ur
     JOIN sys_role r ON ur.role_id = r.id
     WHERE ur.user_id = ? AND r.deleted = 0 AND r.status = 1`,
    [userId],
  );

  const permsRows = await query(
    `SELECT DISTINCT m.perms
     FROM sys_user_role ur
     JOIN sys_role_menu rm ON ur.role_id = rm.role_id
     JOIN sys_menu m ON rm.menu_id = m.id
     WHERE ur.user_id = ? AND m.perms IS NOT NULL AND m.deleted = 0`,
    [userId],
  );

  const menuRows = await query(
    `SELECT DISTINCT m.id, m.parent_id, m.menu_name, m.menu_type, m.perms, m.path, m.component, m.icon, m.sort
     FROM sys_user_role ur
     JOIN sys_role_menu rm ON ur.role_id = rm.role_id
     JOIN sys_menu m ON rm.menu_id = m.id
     WHERE ur.user_id = ? AND m.deleted = 0 AND m.status = 1 AND m.menu_type IN (1,2)
     ORDER BY m.sort ASC, m.id ASC`,
    [userId],
  );

  return {
    user: {
      id: user.id,
      username: user.username,
      nickname: user.nickname,
      deptId: user.dept_id,
      email: user.email,
      phone: user.phone,
    },
    roles: roles.map((r) => ({ id: r.id, roleName: r.role_name, roleCode: r.role_code, dataScope: r.data_scope })),
    perms: permsRows.map((p) => p.perms),
    menus: buildMenuTree(menuRows),
  };
}

// 把扁平菜单列表构造成 { children: [...] } 树
function buildMenuTree(rows) {
  const map = new Map();
  rows.forEach((r) => map.set(r.id, { ...r, children: [] }));
  const roots = [];
  map.forEach((node) => {
    if (node.parent_id && map.has(node.parent_id)) {
      map.get(node.parent_id).children.push(node);
    } else {
      roots.push(node);
    }
  });
  return roots;
}

// 登出：token_version++ 废掉当前所有未过期 token（单设备/多设备一起下线）
async function logout(userId) {
  await query('UPDATE sys_user SET token_version = token_version + 1 WHERE id = ?', [userId]);
  return true;
}

module.exports = { login, logout, getUserProfile };
