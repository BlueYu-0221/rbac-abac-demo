const { query, queryOne } = require('../config/db');
const { BizError } = require('../utils/response');
const { getScopedDeptIds } = require('../middleware/dataScope');

/**
 * 部门树
 * @param {object} user   当前登录用户（scoped 为 true 时用于过滤）
 * @param {boolean} scoped 是否按数据权限裁剪可选部门
 */
async function tree(user = null, scoped = false) {
  const all = await query(
    'SELECT * FROM sys_dept WHERE deleted = 0 ORDER BY sort ASC, id ASC',
  );

  const scopedIds = scoped && user ? await getScopedDeptIds(user) : null;
  const rows = scopedIds ? keepVisibleWithAncestors(all, scopedIds) : all;
  return buildTree(rows);
}

// 只保留可见部门及其祖先：祖先用于撑起层级，标记 disabled 不可选
function keepVisibleWithAncestors(depts, scopedIds) {
  const parentOf = new Map(depts.map((d) => [d.id, d.parent_id]));

  const keep = new Set();
  scopedIds.forEach((id) => {
    for (let cur = id; cur && !keep.has(cur); cur = parentOf.get(cur)) {
      keep.add(cur);
    }
  });

  return depts
    .filter((d) => keep.has(d.id))
    .map((d) => ({ ...d, disabled: !scopedIds.has(d.id) }));
}

// 扁平列表组装成树，保持原有排序
function buildTree(depts) {
  const byId = new Map(depts.map((d) => [d.id, { ...d, children: [] }]));

  const roots = [];
  byId.forEach((node) => {
    const parent = byId.get(node.parent_id);
    if (parent) parent.children.push(node);
    else roots.push(node); // 没有父节点（或父节点被过滤掉）就当根
  });
  return roots;
}

async function list() {
  return query('SELECT * FROM sys_dept WHERE deleted = 0 ORDER BY parent_id, sort, id');
}

async function getById(id) {
  const d = await queryOne('SELECT * FROM sys_dept WHERE id = ? AND deleted = 0', [id]);
  if (!d) throw new BizError('部门不存在', 404);
  return d;
}

async function create(payload) {
  const { parentId = 0, deptName, sort = 0, status = 1 } = payload;
  if (!deptName) throw new BizError('部门名称不能为空', 400);
  const result = await query(
    `INSERT INTO sys_dept (parent_id, dept_name, sort, status, create_time)
     VALUES (?, ?, ?, ?, NOW())`,
    [Number(parentId) || 0, deptName, Number(sort), Number(status)],
  );
  return result.insertId;
}

async function update(id, payload) {
  const exist = await queryOne('SELECT id FROM sys_dept WHERE id = ? AND deleted = 0', [id]);
  if (!exist) throw new BizError('部门不存在', 404);
  const fields = [];
  const params = [];
  const map = { parentId: 'parent_id', deptName: 'dept_name', sort: 'sort', status: 'status' };
  Object.keys(map).forEach((k) => {
    if (payload[k] !== undefined) {
      fields.push(`${map[k]} = ?`);
      params.push(payload[k]);
    }
  });
  if (!fields.length) return true;
  params.push(id);
  await query(`UPDATE sys_dept SET ${fields.join(', ')} WHERE id = ?`, params);
  return true;
}

async function remove(id) {
  const exist = await queryOne('SELECT id FROM sys_dept WHERE id = ? AND deleted = 0', [id]);
  if (!exist) throw new BizError('部门不存在', 404);

  const child = await queryOne('SELECT id FROM sys_dept WHERE parent_id = ? AND deleted = 0 LIMIT 1', [id]);
  if (child) throw new BizError('存在子部门，无法删除', 400);

  const userRef = await queryOne('SELECT id FROM sys_user WHERE dept_id = ? AND deleted = 0 LIMIT 1', [id]);
  if (userRef) throw new BizError('部门下还有用户，无法删除', 400);

  await query('UPDATE sys_dept SET deleted = 1 WHERE id = ?', [id]);
  await query('DELETE FROM sys_role_dept WHERE dept_id = ?', [id]);
  return true;
}

module.exports = { tree, list, getById, create, update, remove };
