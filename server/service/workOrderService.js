const { query, queryOne } = require('../config/db');
const { buildDataScopeSql, assertDeptInScope } = require('../middleware/dataScope');
const { BizError } = require('../utils/response');

/**
 * 工单分页列表 —— 核心演示：自动拼 RBAC data_scope 的数据权限条件
 */
async function page(user, { page = 1, pageSize = 10, keyword = '', deptId = null }) {
  page = Math.max(1, Number(page));
  pageSize = Math.max(1, Math.min(200, Number(pageSize)));
  const offset = (page - 1) * pageSize;

  const where = ['wo.deleted = 0'];
  const params = [];

  if (keyword) {
    where.push('(wo.order_no LIKE ? OR wo.product_name LIKE ?)');
    params.push(`%${keyword}%`, `%${keyword}%`);
  }
  if (deptId !== null && deptId !== undefined && deptId !== '') {
    where.push('wo.dept_id = ?');
    params.push(Number(deptId));
  }

  // 动态拼数据权限条件（RBAC 核心）
  const { whereSql: scopeSql, params: scopeParams } = await buildDataScopeSql(
    user,
    'wo.dept_id',
    'wo.create_by',
  );
  const whereSql = 'WHERE ' + where.join(' AND ') + scopeSql;
  const allParams = [...params, ...scopeParams];

  const totalRow = await queryOne(
    `SELECT COUNT(*) AS cnt FROM mes_work_order wo ${whereSql}`,
    allParams,
  );
  const list = await query(
    `SELECT wo.*, d.dept_name, u.username AS create_by_name
     FROM mes_work_order wo
     LEFT JOIN sys_dept d ON wo.dept_id = d.id
     LEFT JOIN sys_user u ON wo.create_by = u.id
     ${whereSql}
     ORDER BY wo.id DESC
     LIMIT ${pageSize} OFFSET ${offset}`,
    allParams,
  );

  return { total: totalRow.cnt, list, page, pageSize };
}

async function getById(user, id) {
  // 先用数据权限确认这条记录当前用户可见
  const { whereSql, params } = await buildDataScopeSql(user, 'wo.dept_id', 'wo.create_by');
  const sql = `
    SELECT wo.*, d.dept_name, u.username AS create_by_name
    FROM mes_work_order wo
    LEFT JOIN sys_dept d ON wo.dept_id = d.id
    LEFT JOIN sys_user u ON wo.create_by = u.id
    WHERE wo.deleted = 0 AND wo.id = ? ${whereSql}
  `;
  const row = await queryOne(sql, [id, ...params]);
  if (!row) throw new BizError('工单不存在或无权限查看', 404);
  return row;
}

async function create(user, payload) {
  const { orderNo, productName, deptId } = payload;
  if (!orderNo) throw new BizError('工单号不能为空', 400);
  if (!productName) throw new BizError('产品名称不能为空', 400);
  if (!deptId) throw new BizError('所属车间不能为空', 400);
  await assertDeptInScope(user, deptId);

  const result = await query(
    `INSERT INTO mes_work_order (order_no, product_name, dept_id, create_by)
     VALUES (?, ?, ?, ?)`,
    [orderNo, productName, Number(deptId), user.id],
  );
  return result.insertId;
}

async function update(user, id, payload) {
  const { whereSql, params } = await buildDataScopeSql(user, 'dept_id', 'create_by');
  const exist = await queryOne(
    `SELECT id, dept_id FROM mes_work_order WHERE deleted = 0 AND id = ? ${whereSql}`,
    [id, ...params],
  );
  if (!exist) throw new BizError('工单不存在或无权限操作', 404);

  const fields = [];
  const updateParams = [];
  if (payload.orderNo !== undefined) { fields.push('order_no = ?'); updateParams.push(payload.orderNo); }
  if (payload.productName !== undefined) { fields.push('product_name = ?'); updateParams.push(payload.productName); }
  if (payload.deptId !== undefined) {
    // 只有真正改到别的部门时才校验，避免历史数据的创建人连改工单号都被拦住
    if (Number(payload.deptId) !== exist.dept_id) {
      await assertDeptInScope(user, payload.deptId);
    }
    fields.push('dept_id = ?');
    updateParams.push(Number(payload.deptId));
  }
  if (!fields.length) return true;
  updateParams.push(id);
  await query(`UPDATE mes_work_order SET ${fields.join(', ')} WHERE id = ?`, updateParams);
  return true;
}

async function remove(user, id) {
  const { whereSql, params } = await buildDataScopeSql(user, 'dept_id', 'create_by');
  const exist = await queryOne(
    `SELECT id FROM mes_work_order WHERE deleted = 0 AND id = ? ${whereSql}`,
    [id, ...params],
  );
  if (!exist) throw new BizError('工单不存在或无权限操作', 404);
  await query('UPDATE mes_work_order SET deleted = 1 WHERE id = ?', [id]);
  return true;
}

module.exports = { page, getById, create, update, remove };
