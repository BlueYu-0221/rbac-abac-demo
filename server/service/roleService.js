const { query, queryOne } = require('../config/db');
const permCache = require('../utils/permCache');
const { BizError } = require('../utils/response');

async function list() {
  return query(
    'SELECT id, role_name, role_code, data_scope, status, create_time FROM sys_role WHERE deleted = 0 ORDER BY id ASC',
  );
}

async function page({ page = 1, pageSize = 10, keyword = '' }) {
  page = Math.max(1, Number(page));
  pageSize = Math.max(1, Math.min(200, Number(pageSize)));
  const offset = (page - 1) * pageSize;

  const where = ['deleted = 0'];
  const params = [];
  if (keyword) {
    where.push('(role_name LIKE ? OR role_code LIKE ?)');
    params.push(`%${keyword}%`, `%${keyword}%`);
  }
  const whereSql = 'WHERE ' + where.join(' AND ');

  const totalRow = await queryOne(`SELECT COUNT(*) AS cnt FROM sys_role ${whereSql}`, params);
  const list = await query(
    `SELECT * FROM sys_role ${whereSql} ORDER BY id DESC LIMIT ${pageSize} OFFSET ${offset}`,
    params,
  );
  return { total: totalRow.cnt, list, page, pageSize };
}

async function getById(id) {
  const r = await queryOne('SELECT * FROM sys_role WHERE id = ? AND deleted = 0', [id]);
  if (!r) throw new BizError('角色不存在', 404);

  r.menuIds = (await query('SELECT menu_id AS id FROM sys_role_menu WHERE role_id = ?', [id])).map((m) => m.id);
  r.deptIds = (await query('SELECT dept_id AS id FROM sys_role_dept WHERE role_id = ?', [id])).map((d) => d.id);
  return r;
}

async function create(payload) {
  const { roleName, roleCode, dataScope = 4, status = 1, menuIds = [], deptIds = [] } = payload;
  const rn = (roleName || '').toString().trim();
  const rc = (roleCode || '').toString().trim();
  if (!rn || !rc) throw new BizError('角色名称和标识不能为空', 400);

  const dup = await queryOne('SELECT id FROM sys_role WHERE role_code = ? AND deleted = 0', [rc]);
  if (dup) throw new BizError('角色标识已存在', 400);

  const result = await query(
    `INSERT INTO sys_role (role_name, role_code, data_scope, status, create_time, update_time)
     VALUES (?, ?, ?, ?, NOW(), NOW())`,
    [rn, rc, Number(dataScope), Number(status)],
  );
  const roleId = result.insertId;

  if (Array.isArray(menuIds) && menuIds.length) {
    const values = menuIds.map((mid) => [roleId, Number(mid)]);
    await query(
      `INSERT INTO sys_role_menu (role_id, menu_id) VALUES ${values.map(() => '(?,?)').join(',')}`,
      values.flat(),
    );
  }
  if (Array.isArray(deptIds) && deptIds.length) {
    const values = deptIds.map((did) => [roleId, Number(did)]);
    await query(
      `INSERT INTO sys_role_dept (role_id, dept_id) VALUES ${values.map(() => '(?,?)').join(',')}`,
      values.flat(),
    );
  }
  return roleId;
}

async function update(id, payload) {
  const exist = await queryOne('SELECT id FROM sys_role WHERE id = ? AND deleted = 0', [id]);
  if (!exist) throw new BizError('角色不存在', 404);

  const fields = [];
  const params = [];
  ['roleName', 'roleCode'].forEach((k) => {
    if (payload[k] !== undefined) {
      fields.push(`${k === 'roleName' ? 'role_name' : 'role_code'} = ?`);
      params.push(payload[k]);
    }
  });
  if (payload.dataScope !== undefined) {
    fields.push('data_scope = ?');
    params.push(Number(payload.dataScope));
  }
  if (payload.status !== undefined) {
    fields.push('status = ?');
    params.push(Number(payload.status));
  }
  if (fields.length) {
    fields.push('update_time = NOW()');
    params.push(id);
    await query(`UPDATE sys_role SET ${fields.join(', ')} WHERE id = ?`, params);
  }

  if (Array.isArray(payload.menuIds)) {
    await query('DELETE FROM sys_role_menu WHERE role_id = ?', [id]);
    if (payload.menuIds.length) {
      const values = payload.menuIds.map((mid) => [id, Number(mid)]);
      await query(
        `INSERT INTO sys_role_menu (role_id, menu_id) VALUES ${values.map(() => '(?,?)').join(',')}`,
        values.flat(),
      );
    }
  }
  if (Array.isArray(payload.deptIds)) {
    await query('DELETE FROM sys_role_dept WHERE role_id = ?', [id]);
    if (payload.deptIds.length) {
      const values = payload.deptIds.map((did) => [id, Number(did)]);
      await query(
        `INSERT INTO sys_role_dept (role_id, dept_id) VALUES ${values.map(() => '(?,?)').join(',')}`,
        values.flat(),
      );
    }
  }
  // 角色的菜单/状态可能变了，清掉该角色下所有用户的权限缓存
  await permCache.invalidateRole(id);
  return true;
}

async function remove(id) {
  const exist = await queryOne('SELECT id FROM sys_role WHERE id = ? AND deleted = 0', [id]);
  if (!exist) throw new BizError('角色不存在', 404);

  const ref = await queryOne('SELECT id FROM sys_user_role WHERE role_id = ? LIMIT 1', [id]);
  if (ref) throw new BizError('已有用户关联该角色，无法删除', 400);

  // L129 已经保证 sys_user_role 里没有 role_id = id 的记录，所以这里
  // 不会有任何用户持有这个角色的权限缓存，不必调 invalidateRole
  await query('UPDATE sys_role SET deleted = 1, update_time = NOW() WHERE id = ?', [id]);
  await query('DELETE FROM sys_role_menu WHERE role_id = ?', [id]);
  await query('DELETE FROM sys_role_dept WHERE role_id = ?', [id]);
  return true;
}

module.exports = { list, page, getById, create, update, remove };
