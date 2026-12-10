const { query, queryOne } = require('../config/db');
const permCache = require('../utils/permCache');
const { BizError } = require('../utils/response');

async function tree() {
  const rows = await query(
    'SELECT * FROM sys_menu WHERE deleted = 0 ORDER BY sort, id',
  );
  return buildTree(rows);
}

async function list() {
  return query('SELECT * FROM sys_menu WHERE deleted = 0 ORDER BY parent_id, sort, id');
}

async function getById(id) {
  const m = await queryOne('SELECT * FROM sys_menu WHERE id = ? AND deleted = 0', [id]);
  if (!m) throw new BizError('菜单不存在', 404);
  return m;
}

async function create(payload) {
  const { parentId = 0, menuName, menuType, perms, path, component, icon, sort = 0, status = 1 } = payload;
  if (!menuName) throw new BizError('菜单名称不能为空', 400);
  if (![1, 2, 3].includes(Number(menuType))) throw new BizError('菜单类型无效', 400);

  const result = await query(
    `INSERT INTO sys_menu (parent_id, menu_name, menu_type, perms, path, component, icon, sort, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      Number(parentId) || 0,
      menuName,
      Number(menuType),
      perms || null,
      path || null,
      component || null,
      icon || null,
      Number(sort),
      Number(status),
    ],
  );
  return result.insertId;
}

async function update(id, payload) {
  const exist = await queryOne('SELECT id FROM sys_menu WHERE id = ? AND deleted = 0', [id]);
  if (!exist) throw new BizError('菜单不存在', 404);

  const fields = [];
  const params = [];
  const map = {
    parentId: 'parent_id',
    menuName: 'menu_name',
    menuType: 'menu_type',
    perms: 'perms',
    path: 'path',
    component: 'component',
    icon: 'icon',
    sort: 'sort',
    status: 'status',
  };
  Object.keys(map).forEach((k) => {
    if (payload[k] !== undefined) {
      fields.push(`${map[k]} = ?`);
      params.push(payload[k]);
    }
  });
  if (!fields.length) return true;
  params.push(id);
  await query(`UPDATE sys_menu SET ${fields.join(', ')} WHERE id = ?`, params);
  // 权限点本身可能被改，影响面说不清，直接全清
  await permCache.invalidateAll();
  return true;
}

async function remove(id) {
  const exist = await queryOne('SELECT id FROM sys_menu WHERE id = ? AND deleted = 0', [id]);
  if (!exist) throw new BizError('菜单不存在', 404);

  const child = await queryOne('SELECT id FROM sys_menu WHERE parent_id = ? AND deleted = 0 LIMIT 1', [id]);
  if (child) throw new BizError('存在子菜单，无法删除', 400);

  await query('UPDATE sys_menu SET deleted = 1 WHERE id = ?', [id]);
  await query('DELETE FROM sys_role_menu WHERE menu_id = ?', [id]);
  await permCache.invalidateAll();
  return true;
}

function buildTree(rows) {
  const map = new Map();
  rows.forEach((r) => map.set(r.id, { ...r, children: [] }));
  const roots = [];
  map.forEach((node) => {
    if (node.parent_id && node.parent_id !== 0 && map.has(node.parent_id)) {
      map.get(node.parent_id).children.push(node);
    } else {
      roots.push(node);
    }
  });
  return roots;
}

module.exports = { tree, list, getById, create, update, remove };
