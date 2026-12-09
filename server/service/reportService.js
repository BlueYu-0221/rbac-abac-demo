const { pool, query, queryOne } = require('../config/db');
const { buildDataScopeSql } = require('../middleware/dataScope');
const { BizError } = require('../utils/response');

/**
 * 生产报工 Service
 *
 * 这是典型的「业务单据」，比物料主数据多了几层东西：
 *   1. 关联工单：创建报工前先确认工单存在且当前用户有权限看到
 *   2. 冗余 dept_id：数据权限过滤只查报工表本身，不必每次 JOIN 工单
 *   3. 状态机：0 待审核 → 1 已通过 / 2 已驳回，只有待审核状态能审核、删除
 *   4. 事务 + 行锁：审核时 SELECT ... FOR UPDATE，避免两个主管同时审核同一条
 */

const STATUS = { PENDING: 0, APPROVED: 1, REJECTED: 2 };

// 服务端生成报工单号：RP + 日期 + 时间戳后 6 位 + 2 位随机数
function buildReportNo() {
  const d = new Date();
  const pad = (v) => String(v).padStart(2, '0');
  const date = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const suffix = String(Date.now()).slice(-6) + pad(Math.floor(Math.random() * 100));
  return `RP${date}${suffix}`;
}

async function page(user, { page = 1, pageSize = 10, keyword = '', status = null, deptId = null }) {
  page = Math.max(1, Number(page));
  pageSize = Math.max(1, Math.min(200, Number(pageSize)));
  const offset = (page - 1) * pageSize;

  const where = ['r.deleted = 0'];
  const params = [];

  if (keyword) {
    where.push('(r.report_no LIKE ? OR wo.order_no LIKE ? OR wo.product_name LIKE ?)');
    params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
  }
  if (status !== null && status !== undefined && status !== '') {
    where.push('r.status = ?');
    params.push(Number(status));
  }
  if (deptId !== null && deptId !== undefined && deptId !== '') {
    where.push('r.dept_id = ?');
    params.push(Number(deptId));
  }

  // 数据权限：报工单自身的 dept_id / create_by
  const { whereSql: scopeSql, params: scopeParams } = await buildDataScopeSql(
    user,
    'r.dept_id',
    'r.create_by',
  );
  const whereSql = 'WHERE ' + where.join(' AND ') + scopeSql;
  const allParams = [...params, ...scopeParams];

  console.log('whereSql = ', whereSql, allParams);

  const totalRow = await queryOne(
    `SELECT COUNT(*) AS cnt FROM mes_production_report r ${whereSql}`,
    allParams,
  );

  const list = await query(
    `SELECT r.*, wo.order_no, wo.product_name,
            d.dept_name,
            u.username AS create_by_name,
            au.username AS audit_by_name
     FROM mes_production_report r
     LEFT JOIN mes_work_order wo ON r.work_order_id = wo.id
     LEFT JOIN sys_dept d ON r.dept_id = d.id
     LEFT JOIN sys_user u ON r.create_by = u.id
     LEFT JOIN sys_user au ON r.audit_by = au.id
     ${whereSql}
     ORDER BY r.id DESC
     LIMIT ${pageSize} OFFSET ${offset}`,
    allParams,
  );

  return { total: totalRow.cnt, list, page, pageSize };
}

async function create(user, payload) {
  const {
    workOrderId,
    reportQty,
    qualifiedQty = 0,
    defectQty = 0,
    reportDate,
    remark = null,
  } = payload;

  if (!workOrderId) throw new BizError('请选择关联工单', 400);

  const qty = Number(reportQty);
  const okQty = Number(qualifiedQty) || 0;
  const badQty = Number(defectQty) || 0;
  if (!Number.isInteger(qty) || qty <= 0) throw new BizError('报工数量必须为正整数', 400);
  if (!Number.isInteger(okQty) || okQty < 0) throw new BizError('合格数量不能为负数', 400);
  if (!Number.isInteger(badQty) || badQty < 0) throw new BizError('不良数量不能为负数', 400);
  if (okQty + badQty !== qty) throw new BizError('合格数量 + 不良数量必须等于报工数量', 400);

  // 关键：先确认工单对当前用户可见，再允许报工
  const { whereSql, params } = await buildDataScopeSql(user, 'wo.dept_id', 'wo.create_by');
  const workOrder = await queryOne(
    `SELECT wo.id, wo.order_no, wo.dept_id
     FROM mes_work_order wo
     WHERE wo.deleted = 0 AND wo.id = ? ${whereSql}`,
    [Number(workOrderId), ...params],
  );
  if (!workOrder) throw new BizError('关联工单不存在或无权限操作', 404);

  const now = new Date();
  const pad = (v) => String(v).padStart(2, '0');
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const date = reportDate || today;

  const result = await query(
    `INSERT INTO mes_production_report
       (report_no, work_order_id, report_qty, qualified_qty, defect_qty, report_date,
        status, dept_id, remark, create_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      buildReportNo(),
      workOrder.id,
      qty,
      okQty,
      badQty,
      date,
      STATUS.PENDING,
      workOrder.dept_id, // 冗余工单所属车间，供数据权限使用
      remark || null,
      user.id,
    ],
  );
  return { id: result.insertId };
}

/**
 * 审核报工单：status 1 通过 / 2 驳回
 * 事务 + SELECT ... FOR UPDATE 保证同一条记录不会被并发重复审核
 */
async function audit(user, id, { status, remark = null }) {
  const target = Number(status);
  if (![STATUS.APPROVED, STATUS.REJECTED].includes(target)) {
    throw new BizError('审核结果无效', 400);
  }

  const { whereSql, params } = await buildDataScopeSql(user, 'dept_id', 'create_by');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.execute(
      `SELECT id, status FROM mes_production_report
       WHERE id = ? AND deleted = 0 ${whereSql} FOR UPDATE`,
      [Number(id), ...params],
    );
    const report = rows[0];
    if (!report) throw new BizError('报工单不存在或无权限操作', 404);
    if (Number(report.status) !== STATUS.PENDING) {
      throw new BizError('该报工单已审核，不能重复操作', 400);
    }

    await conn.execute(
      `UPDATE mes_production_report
       SET status = ?, audit_by = ?, audit_time = NOW(), audit_remark = ?
       WHERE id = ?`,
      [target, user.id, remark || null, Number(id)],
    );

    await conn.commit();
    return true;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

/**
 * 删除报工单：软删除，仅允许待审核状态
 * 事务 + SELECT ... FOR UPDATE 保证不会与并发的审核冲突
 */
async function remove(user, id) {
  const { whereSql, params } = await buildDataScopeSql(user, 'dept_id', 'create_by');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.execute(
      `SELECT id, status FROM mes_production_report
       WHERE id = ? AND deleted = 0 ${whereSql} FOR UPDATE`,
      [Number(id), ...params],
    );
    const report = rows[0];
    if (!report) throw new BizError('报工单不存在或无权限操作', 404);
    if (Number(report.status) !== STATUS.PENDING) {
      throw new BizError('仅待审核的报工单可以删除', 400);
    }

    await conn.execute(
      'UPDATE mes_production_report SET deleted = 1 WHERE id = ?',
      [Number(id)],
    );

    await conn.commit();
    return true;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

module.exports = { page, create, audit, remove, STATUS };
