const { query, queryOne } = require('../config/db');
const { BizError } = require('../utils/response');

/**
 * 物料主数据 Service
 *
 * 与工单 / 报工不同，物料属于「主数据」：
 *   - 全局共享，不做 data_scope 数据权限过滤
 *   - 重点在唯一编码、状态、库存阈值等基础约束
 * 这是全栈开发中很典型的一类表：读多写少、要求编码唯一、需要防重复提交。
 */

async function page({ page = 1, pageSize = 10, keyword = '', category = '', status = null }) {
  page = Math.max(1, Number(page));
  pageSize = Math.max(1, Math.min(200, Number(pageSize)));
  const offset = (page - 1) * pageSize;

  const where = ['deleted = 0'];
  const params = [];

  if (keyword) {
    where.push('(material_code LIKE ? OR material_name LIKE ?)');
    params.push(`%${keyword}%`, `%${keyword}%`);
  }
  if (category) {
    where.push('category = ?');
    params.push(category);
  }
  // status 允许传 0，所以不能用真值判断
  if (status !== null && status !== undefined && status !== '') {
    where.push('status = ?');
    params.push(Number(status));
  }

  const whereSql = 'WHERE ' + where.join(' AND ');

  const totalRow = await queryOne(`SELECT COUNT(*) AS cnt FROM mes_material ${whereSql}`, params);
  const list = await query(
    `SELECT id, material_code, material_name, spec, unit, category,
            stock_qty, safety_stock, status, create_time, update_time
     FROM mes_material
     ${whereSql}
     ORDER BY id DESC
     LIMIT ${pageSize} OFFSET ${offset}`,
    params,
  );

  return { total: totalRow.cnt, list, page, pageSize };
}

async function getById(id) {
  const row = await queryOne(
    'SELECT * FROM mes_material WHERE id = ? AND deleted = 0',
    [id],
  );
  if (!row) throw new BizError('物料不存在', 404);
  return row;
}

// 编码唯一性校验：新增时排除自身
async function assertCodeUnique(materialCode, excludeId = null) {
  const params = [materialCode];
  let sql = 'SELECT id FROM mes_material WHERE material_code = ? AND deleted = 0';
  if (excludeId) {
    sql += ' AND id <> ?';
    params.push(excludeId);
  }
  const exist = await queryOne(sql, params);
  if (exist) throw new BizError(`物料编码「${materialCode}」已存在`, 409);
}

async function create(user, payload) {
  const {
    materialCode,
    materialName,
    spec = null,
    unit = null,
    category = null,
    stockQty = 0,
    safetyStock = 0,
    status = 1,
  } = payload;

  if (!materialCode || !String(materialCode).trim()) throw new BizError('物料编码不能为空', 400);
  if (!materialName || !String(materialName).trim()) throw new BizError('物料名称不能为空', 400);

  const code = String(materialCode).trim();
  await assertCodeUnique(code);

  const result = await query(
    `INSERT INTO mes_material
       (material_code, material_name, spec, unit, category, stock_qty, safety_stock, status, create_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      code,
      String(materialName).trim(),
      spec || null,
      unit || null,
      category || null,
      Math.max(0, Number(stockQty) || 0),
      Math.max(0, Number(safetyStock) || 0),
      Number(status) === 0 ? 0 : 1,
      user.id,
    ],
  );
  return result.insertId;
}

async function update(id, payload) {
  const exist = await queryOne('SELECT id FROM mes_material WHERE id = ? AND deleted = 0', [id]);
  if (!exist) throw new BizError('物料不存在', 404);

  // 编码变更时同样要做唯一校验
  if (payload.materialCode !== undefined) {
    const code = String(payload.materialCode).trim();
    if (!code) throw new BizError('物料编码不能为空', 400);
    await assertCodeUnique(code, id);
  }
  if (payload.materialName !== undefined && !String(payload.materialName).trim()) {
    throw new BizError('物料名称不能为空', 400);
  }

  const fields = [];
  const params = [];
  const map = {
    materialCode: 'material_code',
    materialName: 'material_name',
    spec: 'spec',
    unit: 'unit',
    category: 'category',
    stockQty: 'stock_qty',
    safetyStock: 'safety_stock',
    status: 'status',
  };

  Object.keys(map).forEach((key) => {
    if (payload[key] === undefined) return;
    fields.push(`${map[key]} = ?`);
    let value = payload[key];
    if (key === 'materialCode' || key === 'materialName') value = String(value).trim();
    if (key === 'stockQty' || key === 'safetyStock') value = Math.max(0, Number(value) || 0);
    if (key === 'status') value = Number(value) === 0 ? 0 : 1;
    params.push(value);
  });

  if (!fields.length) return true;
  params.push(id);
  await query(`UPDATE mes_material SET ${fields.join(', ')} WHERE id = ?`, params);
  return true;
}

async function remove(id) {
  const material = await queryOne(
    'SELECT id, stock_qty FROM mes_material WHERE id = ? AND deleted = 0',
    [id],
  );
  if (!material) throw new BizError('物料不存在', 404);
  // 业务约束：还有库存的物料不允许删除，避免账实不符
  if (Number(material.stock_qty) > 0) {
    throw new BizError('该物料仍有库存，请先清零库存再删除', 400);
  }
  await query('UPDATE mes_material SET deleted = 1 WHERE id = ?', [id]);
  return true;
}

module.exports = { page, getById, create, update, remove };
