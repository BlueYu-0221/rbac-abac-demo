const { query, queryOne } = require('../config/db');
const { buildDataScopeSql } = require('../middleware/dataScope');

/**
 * 生产看板 Service
 *
 * 这一层几乎全是「读」：把 OLTP 明细表聚合成报表数据。
 * 学习点：
 *   1. 统计类接口同样要套数据权限，否则会被越权看到别的车间产量
 *   2. SUM / COUNT / GROUP BY / CASE WHEN 是报表 SQL 的基本功
 *   3. 返回给前端的数据结构尽量「前端友好」，比如日期补零、比率算好
 */

const REPORT_DONE = 1; // 只统计已通过审核的报工

async function overview(user) {
  const reportScope = await buildDataScopeSql(user, 'r.dept_id', 'r.create_by');

  const doneRow = await queryOne(
    `SELECT COUNT(*) AS cnt,
            COALESCE(SUM(r.report_qty), 0) AS qty,
            COALESCE(SUM(r.qualified_qty), 0) AS qualified,
            COALESCE(SUM(r.defect_qty), 0) AS defect
     FROM mes_production_report r
     WHERE r.deleted = 0 AND r.status = ? ${reportScope.whereSql}`,
    [REPORT_DONE, ...reportScope.params],
  );

  const pendingRow = await queryOne(
    `SELECT COUNT(*) AS cnt
     FROM mes_production_report r
     WHERE r.deleted = 0 AND r.status = 0 ${reportScope.whereSql}`,
    reportScope.params,
  );

  const woScope = await buildDataScopeSql(user, 'wo.dept_id', 'wo.create_by');
  const woRow = await queryOne(
    `SELECT COUNT(*) AS cnt FROM mes_work_order wo
     WHERE wo.deleted = 0 ${woScope.whereSql}`,
    woScope.params,
  );

  const materialRow = await queryOne(
    `SELECT COUNT(*) AS cnt,
            COALESCE(SUM(CASE WHEN stock_qty < safety_stock THEN 1 ELSE 0 END), 0) AS low
     FROM mes_material
     WHERE deleted = 0 AND status = 1`,
  );

  const reportQty = Number(doneRow.qty) || 0;
  const qualifiedQty = Number(doneRow.qualified) || 0;

  return {
    workOrderTotal: Number(woRow.cnt) || 0,
    reportQty,
    qualifiedQty,
    defectQty: Number(doneRow.defect) || 0,
    qualifiedRate: reportQty > 0 ? Number(((qualifiedQty / reportQty) * 100).toFixed(2)) : 0,
    pendingReports: Number(pendingRow.cnt) || 0,
    materialTotal: Number(materialRow.cnt) || 0,
    lowStockCount: Number(materialRow.low) || 0,
  };
}

// 各车间已审核报工产量
async function workshopOutput(user) {
  const scope = await buildDataScopeSql(user, 'r.dept_id', 'r.create_by');
  return query(
    `SELECT r.dept_id,
            d.dept_name,
            COALESCE(SUM(r.report_qty), 0) AS qty,
            COALESCE(SUM(r.qualified_qty), 0) AS qualified
     FROM mes_production_report r
     LEFT JOIN sys_dept d ON r.dept_id = d.id
     WHERE r.deleted = 0 AND r.status = ? ${scope.whereSql}
     GROUP BY r.dept_id, d.dept_name
     ORDER BY qty DESC`,
    [REPORT_DONE, ...scope.params],
  );
}

// 近 N 天报工趋势（前端友好：缺失日期补 0）
async function trend(user, days = 7) {
  const n = Math.max(1, Math.min(90, Number(days) || 7));
  const scope = await buildDataScopeSql(user, 'r.dept_id', 'r.create_by');

  const rows = await query(
    `SELECT r.report_date,
            COALESCE(SUM(r.report_qty), 0) AS qty,
            COALESCE(SUM(r.qualified_qty), 0) AS qualified,
            COALESCE(SUM(r.defect_qty), 0) AS defect
     FROM mes_production_report r
     WHERE r.deleted = 0 AND r.status = ?
       AND r.report_date >= DATE_SUB(CURDATE(), INTERVAL ${n - 1} DAY)
       ${scope.whereSql}
     GROUP BY r.report_date
     ORDER BY r.report_date ASC`,
    [REPORT_DONE, ...scope.params],
  );

  const map = new Map(
    rows.map((r) => [
      String(r.report_date).slice(0, 10),
      { qty: Number(r.qty), qualified: Number(r.qualified), defect: Number(r.defect) },
    ]),
  );

  const result = [];
  const pad = (v) => String(v).padStart(2, '0');
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const hit = map.get(key) || { qty: 0, qualified: 0, defect: 0 };
    result.push({ date: key, ...hit });
  }
  return result;
}

// 报工状态分布
async function reportStatus(user) {
  const scope = await buildDataScopeSql(user, 'r.dept_id', 'r.create_by');
  const rows = await query(
    `SELECT r.status, COUNT(*) AS cnt
     FROM mes_production_report r
     WHERE r.deleted = 0 ${scope.whereSql}
     GROUP BY r.status`,
    scope.params,
  );
  return rows.map((r) => ({ status: Number(r.status), count: Number(r.cnt) }));
}

// 库存预警：低于安全库存的物料
async function lowStock() {
  return query(
    `SELECT id, material_code, material_name, unit, stock_qty, safety_stock,
            (safety_stock - stock_qty) AS shortage
     FROM mes_material
     WHERE deleted = 0 AND status = 1 AND stock_qty < safety_stock
     ORDER BY shortage DESC
     LIMIT 8`,
  );
}

module.exports = { overview, workshopOutput, trend, reportStatus, lowStock };
