const { query } = require('../config/db');
const { SUPER_ADMIN_ID } = require('./auth');
const { BizError } = require('../utils/response');

/**
 * 数据权限（data_scope）
 *
 * 整件事只分两步：
 *   1. 先回答「当前用户能看哪些数据」，得到一个范围对象 { all, deptIds, self }
 *   2. 再把范围翻译成 SQL：dept_id IN (...) 和 create_by = ? 用 OR 连起来
 *
 * 角色的 data_scope 编码：
 *   1 全部数据      → all = true，不拼条件
 *   2 本部门及下级   → deptIds = 本部门 + 递归子部门
 *   3 本部门        → deptIds = 本部门
 *   4 仅本人        → self = true
 *   5 自定义部门     → deptIds = sys_role_dept 里绑定的部门
 *
 * 多角色取并集（OR）。另外 2/3 会顺带把 self 打开，避免「跨部门建的数据
 * 创建人自己反而看不到」。最终 SQL 长这样：
 *   AND (dept_id IN (?, ?) OR create_by = ?)
 *
 * 用法：
 *   const { whereSql, params } = await buildDataScopeSql(req.user, 'wo.dept_id', 'wo.create_by');
 *   const sql = `SELECT * FROM mes_work_order wo WHERE wo.deleted = 0 ${whereSql}`;
 */

const DATA_SCOPE = {
  ALL: 1,
  DEPT_AND_CHILD: 2, // 本部门 + 递归子部门
  DEPT: 3, // 本部门
  SELF: 4, // 本人创建
  CUSTOM: 5, // sys_role_dept 里绑定的部门
};

// 同一次请求内多次构建数据权限时复用角色查询（req.user 每个请求都是新对象）
const roleScopeCache = new WeakMap();

function loadUserScopes(user) {
  const cached = roleScopeCache.get(user);
  if (cached) return cached;

  const pending = query(
    `SELECT r.data_scope
     FROM sys_user_role ur
     JOIN sys_role r ON ur.role_id = r.id
     WHERE ur.user_id = ? AND r.deleted = 0 AND r.status = 1`,
    [user.id],
  )
    .then((rows) => rows.map((r) => Number(r.data_scope)))
    .catch((e) => {
      roleScopeCache.delete(user);
      throw e;
    });

  roleScopeCache.set(user, pending);
  return pending;
}

/**
 * 第一步：算出可见范围
 *   all     = true 表示不受限
 *   deptIds = 可见的部门集合
 *   self    = 是否还能看「本人创建」的数据
 */
async function getDataScope(user) {
  // 超级管理员 / 任一角色为「全部数据」→ 直接放开
  if (user.id === SUPER_ADMIN_ID) return { all: true, deptIds: new Set(), self: false };

  const scopes = await loadUserScopes(user);
  if (scopes.includes(DATA_SCOPE.ALL)) return { all: true, deptIds: new Set(), self: false };

  const deptIds = new Set();
  let self = scopes.includes(DATA_SCOPE.SELF);

  // 2 / 3：本部门 [及下级]
  if (scopes.includes(DATA_SCOPE.DEPT_AND_CHILD) || scopes.includes(DATA_SCOPE.DEPT)) {
    self = true;
    if (user.deptId) {
      deptIds.add(user.deptId);
      if (scopes.includes(DATA_SCOPE.DEPT_AND_CHILD)) {
        (await getAllChildDeptIds(user.deptId)).forEach((id) => deptIds.add(id));
      }
    }
    // 用户没挂部门时 deptIds 为空，自然退化成「仅本人」
  }

  // 5：角色在 sys_role_dept 里绑定的部门
  if (scopes.includes(DATA_SCOPE.CUSTOM)) {
    const rows = await query(
      `SELECT DISTINCT rd.dept_id
       FROM sys_user_role ur
       JOIN sys_role r ON ur.role_id = r.id
       JOIN sys_role_dept rd ON r.id = rd.role_id
       WHERE ur.user_id = ? AND r.deleted = 0 AND r.status = 1 AND r.data_scope = ?`,
      [user.id, DATA_SCOPE.CUSTOM],
    );
    rows.forEach((r) => deptIds.add(r.dept_id));
  }

  return { all: false, deptIds, self };
}

/**
 * 第二步：把范围翻译成 SQL 片段
 */
async function buildDataScopeSql(user, deptCol = 'dept_id', createByCol = 'create_by') {
  const { all, deptIds, self } = await getDataScope(user);
  if (all) return { whereSql: '', params: [] };

  const rules = [];
  const params = [];

  if (deptIds.size) {
    rules.push(`${deptCol} IN (${[...deptIds].map(() => '?').join(',')})`);
    params.push(...deptIds);
  }
  if (self) {
    rules.push(`${createByCol} = ?`);
    params.push(user.id);
  }

  // 没配出任何范围（比如没角色）→ 默认只能看自己
  if (!rules.length) {
    rules.push(`${createByCol} = ?`);
    params.push(user.id);
  }

  return { whereSql: ` AND (${rules.join(' OR ')})`, params };
}

/**
 * 写侧校验：目标部门必须落在可见部门里。
 * 纯「本人」范围不限制部门——建完单靠 create_by 就能看到。
 */
async function assertDeptInScope(user, deptId) {
  const { all, deptIds } = await getDataScope(user);
  if (all || !deptIds.size) return;
  if (!deptIds.has(Number(deptId))) {
    throw new BizError('无权在该部门下操作数据', 403);
  }
}

/**
 * 给下拉/树用：返回可见部门集合；null 表示不限制。
 */
async function getScopedDeptIds(user) {
  const { all, deptIds } = await getDataScope(user);
  if (all || !deptIds.size) return null;
  return deptIds;
}

// 递归找所有下级部门（层级不深，循环查询够用）
async function getAllChildDeptIds(parentId) {
  const result = [];
  const queue = [parentId];
  while (queue.length) {
    const cur = queue.shift();
    const children = await query('SELECT id FROM sys_dept WHERE parent_id = ? AND deleted = 0', [cur]);
    children.forEach((c) => {
      result.push(c.id);
      queue.push(c.id);
    });
  }
  return result;
}

module.exports = { buildDataScopeSql, assertDeptInScope, getScopedDeptIds };
