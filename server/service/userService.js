const bcrypt = require('bcryptjs');
const { query, queryOne } = require('../config/db');
const permCache = require('../utils/permCache');
const { BizError } = require('../utils/response');

/**
 * 分页列表：按 username/nickname 模糊，status 精确
 */
async function page({ page = 1, pageSize = 10, keyword = '', status = null }) {
  page = Math.max(1, Number(page));
  pageSize = Math.max(1, Math.min(200, Number(pageSize)));
  const offset = (page - 1) * pageSize;

  const where = ['u.deleted = 0'];
  const params = [];
  if (keyword) {
    where.push('(u.username LIKE ? OR u.nickname LIKE ?)');
    params.push(`%${keyword}%`, `%${keyword}%`);
  }
  if (status !== null && status !== undefined && status !== '') {
    where.push('u.status = ?');
    params.push(Number(status));
  }
  const whereSql = 'WHERE ' + where.join(' AND ');

  const totalRow = await queryOne(`SELECT COUNT(*) AS cnt FROM sys_user u ${whereSql}`, params);
  const list = await query(
    `SELECT u.id, u.username, u.nickname, u.dept_id, u.email, u.phone, u.status, u.create_time
     FROM sys_user u ${whereSql}
     ORDER BY u.id DESC
     LIMIT ${pageSize} OFFSET ${offset}`,
    params,
  );

  // 批量查角色
  if (list.length) {
    const userIds = list.map((u) => u.id);
    const roles = await query(
      `SELECT ur.user_id, r.id, r.role_name, r.role_code
       FROM sys_user_role ur
       JOIN sys_role r ON ur.role_id = r.id
       WHERE ur.user_id IN (?)`,
      [userIds],
    );
    list.forEach((u) => {
      u.roles = roles.filter((r) => r.user_id === u.id).map((r) => ({
        id: r.id,
        roleName: r.role_name,
        roleCode: r.role_code,
      }));
    });
  }
  return { total: totalRow.cnt, list, page, pageSize };
}

async function getById(id) {
  const u = await queryOne(
    `SELECT id, username, nickname, dept_id, email, phone, status, create_time, update_time
     FROM sys_user WHERE id = ? AND deleted = 0`,
    [id],
  );
  if (!u) throw new BizError('用户不存在', 404);
  u.roles = await query(
    `SELECT r.id, r.role_name, r.role_code
     FROM sys_user_role ur JOIN sys_role r ON ur.role_id = r.id
     WHERE ur.user_id = ?`,
    [id],
  );
  return u;
}

async function create(payload) {
  const { username, password, nickname, deptId, email, phone, status, roleIds = [] } = payload;
  const uname = (username || '').toString().trim();
  const pwd = (password || '').toString();
  if (!uname) throw new BizError('账号不能为空', 400);
  if (!pwd) throw new BizError('密码不能为空', 400);
  if (pwd.length < 6) throw new BizError('密码至少 6 位', 400);

  const dup = await queryOne('SELECT id FROM sys_user WHERE username = ? AND deleted = 0', [uname]);
  if (dup) throw new BizError('账号已存在', 400);

  const hash = await bcrypt.hash(pwd, 10);
  const result = await query(
    `INSERT INTO sys_user (username, password, nickname, dept_id, email, phone, status, create_time, update_time)
     VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
    [
      uname,
      hash,
      nickname || null,
      deptId || null,
      email || null,
      phone || null,
      status === 0 ? 0 : 1,
    ],
  );
  const userId = result.insertId;

  if (Array.isArray(roleIds) && roleIds.length) {
    const values = roleIds.map((rid) => [userId, Number(rid)]);
    await query(
      `INSERT INTO sys_user_role (user_id, role_id) VALUES ${values.map(() => '(?,?)').join(',')}`,
      values.flat(),
    );
  }
  return userId;
}

async function update(id, payload) {
  const exist = await queryOne('SELECT id FROM sys_user WHERE id = ? AND deleted = 0', [id]);
  if (!exist) throw new BizError('用户不存在', 404);

  const fields = [];
  const params = [];

  ['nickname', 'email', 'phone'].forEach((k) => {
    if (payload[k] !== undefined) {
      fields.push(`${k} = ?`);
      params.push(payload[k] || null);
    }
  });
  if (payload.deptId !== undefined) {
    fields.push('dept_id = ?');
    params.push(payload.deptId || null);
  }
  if (payload.status !== undefined) {
    fields.push('status = ?');
    params.push(Number(payload.status));
  }
  if (fields.length) {
    fields.push('update_time = NOW()');
    params.push(id);
    await query(`UPDATE sys_user SET ${fields.join(', ')} WHERE id = ?`, params);
  }

  if (Array.isArray(payload.roleIds)) {
    await query('DELETE FROM sys_user_role WHERE user_id = ?', [id]);
    if (payload.roleIds.length) {
      const values = payload.roleIds.map((rid) => [id, Number(rid)]);
      await query(
        `INSERT INTO sys_user_role (user_id, role_id) VALUES ${values.map(() => '(?,?)').join(',')}`,
        values.flat(),
      );
    }
    // 角色变了，这个人的权限缓存作废
    await permCache.invalidateUser(id);
  }
  return true;
}

async function remove(id) {
  if (Number(id) === 1) throw new BizError('超级管理员不可删除', 400);
  const exist = await queryOne('SELECT id FROM sys_user WHERE id = ? AND deleted = 0', [id]);
  if (!exist) throw new BizError('用户不存在', 404);
  await query('UPDATE sys_user SET deleted = 1, update_time = NOW() WHERE id = ?', [id]);
  await query('DELETE FROM sys_user_role WHERE user_id = ?', [id]);
  await permCache.invalidateUser(id);
  return true;
}

async function resetPassword(id, newPassword) {
  const exist = await queryOne('SELECT id FROM sys_user WHERE id = ? AND deleted = 0', [id]);
  if (!exist) throw new BizError('用户不存在', 404);
  const pwd = (newPassword || '').toString();
  if (pwd.length < 6) throw new BizError('密码至少 6 位', 400);
  const hash = await bcrypt.hash(pwd, 10);
  await query(
    'UPDATE sys_user SET password = ?, token_version = token_version + 1, update_time = NOW() WHERE id = ?',
    [hash, id],
  );
  return true;
}

module.exports = { page, getById, create, update, remove, resetPassword };
