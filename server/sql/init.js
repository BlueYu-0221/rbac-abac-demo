/**
 * 初始化演示数据（可重复执行，会补齐 / 纠正演示数据）
 *   1) mysql -uroot -p rbac_abac_demo < sql/mes_schema.sql   # 建物料 / 报工表
 *   2) cd server && node sql/init.js                          # 写入演示数据
 *
 * 若数据库是旧版 user_init.sql 初始化的，init.js 会自动纠正菜单结构。
 *
 * 会创建：
 *   部门：集团 / 生产中心 / 装配车间 / 焊接车间
 *   角色：超级管理员 / 车间主管 / 操作工
 *   菜单：系统管理 + MES（工单 / 物料 / 报工 / 看板）
 *   用户：admin 及原有演示账号（已存在则保留原密码，脚本结束会打印账号）
 *   数据：3 条工单、5 条物料、5 条报工
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');

async function run() {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // ---- 1. 部门 ----
    const [dept] = await conn.query(`
      INSERT INTO sys_dept (id, parent_id, dept_name, sort, status, create_time) VALUES
      (1, 0, '集团总部', 1, 1, NOW()),
      (2, 1, '生产中心', 1, 1, NOW()),
      (3, 2, '装配车间', 1, 1, NOW()),
      (4, 2, '焊接车间', 2, 1, NOW())
      ON DUPLICATE KEY UPDATE
        parent_id = VALUES(parent_id),
        dept_name = VALUES(dept_name),
        sort = VALUES(sort),
        status = VALUES(status)
    `);
    console.log('✅ 部门写入完成');

    // ---- 2. 角色 ----
    await conn.query(`
      INSERT INTO sys_role (id, role_name, role_code, data_scope, status, create_time, update_time) VALUES
      (1, '超级管理员', 'super_admin', 1, 1, NOW(), NOW()),
      (2, '车间主管', 'workshop_admin', 2, 1, NOW(), NOW()),
      (3, '操作工', 'worker', 4, 1, NOW(), NOW())
      ON DUPLICATE KEY UPDATE
        role_name = VALUES(role_name),
        role_code = VALUES(role_code),
        data_scope = VALUES(data_scope),
        status = VALUES(status)
    `);
    console.log('✅ 角色写入完成');

    // ---- 3. 菜单 ----
    const menus = [
      // 顶级菜单
      [1, 0, '系统管理', 1, null, '/system', null, 'setting', 1, 1],
      [2, 0, 'MES 生产', 1, null, '/mes', null, 'tool', 2, 1],
      // 系统管理子菜单
      [10, 1, '用户管理', 1, 'sys:user:list', '/system/user', '@/views/system/user/index', null, 1, 1],
      [11, 1, '角色管理', 1, 'sys:role:list', '/system/role', '@/views/system/role/index', null, 2, 1],
      [12, 1, '菜单管理', 1, 'sys:menu:list', '/system/menu', '@/views/system/menu/index', null, 3, 1],
      [13, 1, '部门管理', 1, 'sys:dept:list', '/system/dept', '@/views/system/dept/index', null, 4, 1],
      // 用户管理按钮
      [101, 10, '新增用户', 2, 'sys:user:add', null, null, null, 1, 1],
      [102, 10, '编辑用户', 2, 'sys:user:edit', null, null, null, 2, 1],
      [103, 10, '删除用户', 2, 'sys:user:delete', null, null, null, 3, 1],
      // MES 子菜单：工单
      [20, 2, '工单列表', 1, 'sys:workorder:list', '/mes/workorder', '@/views/mes/workorder/index', null, 1, 1],
      [201, 20, '新增工单', 2, 'sys:workorder:add', null, null, null, 1, 1],
      [202, 20, '编辑工单', 2, 'sys:workorder:edit', null, null, null, 2, 1],
      [203, 20, '删除工单', 2, 'sys:workorder:delete', null, null, null, 3, 1],
      // MES 子菜单：物料主数据
      [21, 2, '物料管理', 1, 'mes:material:list', '/mes/material', '@/views/mes/material/index', 'box', 2, 1],
      [211, 21, '新增物料', 2, 'mes:material:add', null, null, null, 1, 1],
      [212, 21, '编辑物料', 2, 'mes:material:edit', null, null, null, 2, 1],
      [213, 21, '删除物料', 2, 'mes:material:delete', null, null, null, 3, 1],
      // MES 子菜单：生产报工
      [22, 2, '生产报工', 1, 'mes:report:list', '/mes/report', '@/views/mes/report/index', 'document', 3, 1],
      [221, 22, '新增报工', 2, 'mes:report:add', null, null, null, 1, 1],
      [222, 22, '审核报工', 2, 'mes:report:audit', null, null, null, 2, 1],
      [223, 22, '删除报工', 2, 'mes:report:delete', null, null, null, 3, 1],
      // MES 子菜单：生产看板
      [23, 2, '生产看板', 1, 'mes:dashboard:view', '/mes/dashboard', '@/views/mes/dashboard/index', 'data-line', 4, 1],
    ];
    for (const m of menus) {
      await conn.query(
        `INSERT INTO sys_menu (id, parent_id, menu_name, menu_type, perms, path, component, icon, sort, status)
         VALUES (?,?,?,?,?,?,?,?,?,?)
         ON DUPLICATE KEY UPDATE
           parent_id = VALUES(parent_id),
           menu_name = VALUES(menu_name),
           menu_type = VALUES(menu_type),
           perms = VALUES(perms),
           path = VALUES(path),
           component = VALUES(component),
           icon = VALUES(icon),
           sort = VALUES(sort),
           status = VALUES(status)`,
        m,
      );
    }
    // 兼容旧版 user_init.sql 留下的 3/4/5 号按钮菜单，避免和新结构冲突
    await conn.query('DELETE FROM sys_menu WHERE id IN (3, 4, 5)');
    console.log('✅ 菜单写入完成');

    // ---- 4. 用户 ----
    const hash = await bcrypt.hash('123456', 10);
    await conn.query(
      `INSERT INTO sys_user (id, username, password, nickname, dept_id, email, phone, status, create_time, update_time) VALUES
       (1, 'admin', ?, '超级管理员', 1, 'admin@demo.com', '13800000001', 1, NOW(), NOW()),
       (2, 'supervisor', ?, '装配车间主管', 3, 'supervisor@demo.com', '13800000002', 1, NOW(), NOW()),
       (3, 'worker', ?, '操作工小王', 3, 'worker@demo.com', '13800000003', 1, NOW(), NOW())
       ON DUPLICATE KEY UPDATE nickname = VALUES(nickname)`,
      [hash, hash, hash],
    );
    console.log('✅ 用户写入完成');

    // ---- 5. 用户-角色 ----
    const ur = [
      [1, 1],           // admin → super_admin
      [2, 2],           // supervisor → workshop_admin
      [3, 3],           // worker → worker
    ];
    await conn.query('DELETE FROM sys_user_role');
    await conn.query(
      `INSERT INTO sys_user_role (user_id, role_id) VALUES ${ur.map(() => '(?,?)').join(',')}`,
      ur.flat(),
    );
    console.log('✅ 用户-角色关联写入完成');

    // ---- 6. 角色-菜单 ----
    // super_admin 绑定所有菜单
    const allMenuIds = menus.map((m) => m[0]);
    // workshop_admin：MES 全部业务 + 部门管理 + 查看用户/角色，但不含重置类危险按钮
    const workshopMenuIds = [
      1, 2, 10, 11, 13, 20, 201, 202, 203, 101,
      21, 211, 212, // 物料：可增改，不可删
      22, 221, 222, // 报工：可新增、可审核，不可删
      23, // 看板
    ];
    // worker：工单列表 + 新增、物料查看、报工新增、看板
    const workerMenuIds = [2, 20, 201, 21, 22, 221, 23];

    await conn.query('DELETE FROM sys_role_menu');
    const roleMenu = [];
    allMenuIds.forEach((mid) => roleMenu.push([1, mid]));
    workshopMenuIds.forEach((mid) => roleMenu.push([2, mid]));
    workerMenuIds.forEach((mid) => roleMenu.push([3, mid]));
    await conn.query(
      `INSERT INTO sys_role_menu (role_id, menu_id) VALUES ${roleMenu.map(() => '(?,?)').join(',')}`,
      roleMenu.flat(),
    );
    console.log('✅ 角色-菜单关联写入完成');

    // ---- 7. 角色-部门（自定义数据范围演示用，这里先空）----
    await conn.query('DELETE FROM sys_role_dept');

    // ---- 8. 示例工单 ----
    const orders = [
      ['WO-2026-001', '电动汽车驱动电机 A1', 3, 2],
      ['WO-2026-002', '电动汽车电池包 B2', 4, 2],
      ['WO-2026-003', '充电桩控制板 C1', 3, 3],
    ];
    for (const [orderNo, productName, deptId, createBy] of orders) {
      await conn.query(
        `INSERT INTO mes_work_order (order_no, product_name, dept_id, create_by, create_time, deleted)
         SELECT ?, ?, ?, ?, NOW(), 0
         FROM DUAL
         WHERE NOT EXISTS (
           SELECT 1 FROM mes_work_order WHERE order_no = ? AND deleted = 0
         )`,
        [orderNo, productName, deptId, createBy, orderNo],
      );
    }
    console.log('✅ 示例工单写入完成');

    // ---- 9. 示例物料（其中 2 条库存低于安全库存，用于看板预警）----
    await conn.query(`
      INSERT INTO mes_material
        (material_code, material_name, spec, unit, category, stock_qty, safety_stock, status, create_by)
      VALUES
      ('M-1001', '驱动电机定子', 'Φ180 铜绕组', '件', '半成品', 120, 50, 1, 1),
      ('M-1002', '电机转子', '带磁钢', '件', '半成品', 30, 50, 1, 1),
      ('M-2001', '六角螺栓 M8', '304 不锈钢', '个', '标准件', 5000, 1000, 1, 1),
      ('M-3001', '电池模组外壳', '铝合金', '件', '原材料', 800, 200, 1, 1),
      ('M-4001', '接线端子', '紫铜', '个', '标准件', 200, 300, 1, 1)
      ON DUPLICATE KEY UPDATE
        material_name = VALUES(material_name),
        stock_qty = VALUES(stock_qty),
        safety_stock = VALUES(safety_stock)
    `);
    console.log('✅ 示例物料写入完成');

    // ---- 10. 示例报工（关联上面 3 条工单，覆盖待审核/已通过/已驳回三种状态）----
    const dayAgo = (n) => {
      const d = new Date();
      d.setDate(d.getDate() - n);
      const pad = (v) => String(v).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    };
    const reports = [
      // [报工单号, 工单号, 报工数, 合格数, 不良数, 状态, 几天前, 备注, 创建人]
      ['RP-DEMO-001', 'WO-2026-001', 100, 96, 4, 1, 1, '白班报工', 2],
      ['RP-DEMO-002', 'WO-2026-002', 80, 80, 0, 1, 2, '夜班报工', 2],
      ['RP-DEMO-003', 'WO-2026-003', 60, 57, 3, 1, 3, '试产报工', 3],
      ['RP-DEMO-004', 'WO-2026-001', 50, 48, 2, 0, 0, '待主管审核', 3],
      ['RP-DEMO-005', 'WO-2026-002', 40, 40, 0, 2, 4, '数量填写有误，已驳回', 2],
    ];
    for (const [no, orderNo, qty, ok, bad, status, daysAgo, remark, creator] of reports) {
      await conn.query(
        `INSERT INTO mes_production_report
           (report_no, work_order_id, report_qty, qualified_qty, defect_qty, report_date,
            status, dept_id, remark, audit_by, audit_time, create_by)
         SELECT ?, wo.id, ?, ?, ?, ?, ?, wo.dept_id, ?,
                CASE WHEN ? = 1 THEN 1 ELSE NULL END,
                CASE WHEN ? = 1 THEN NOW() ELSE NULL END,
                ?
         FROM mes_work_order wo
         WHERE wo.order_no = ? AND wo.deleted = 0
         ORDER BY wo.id ASC
         LIMIT 1
         ON DUPLICATE KEY UPDATE
           report_qty = VALUES(report_qty),
           qualified_qty = VALUES(qualified_qty),
           defect_qty = VALUES(defect_qty),
           status = VALUES(status)`,
        [no, qty, ok, bad, dayAgo(daysAgo), status, remark, status, status, creator, orderNo],
      );
    }
    console.log('✅ 示例报工写入完成');

    await conn.commit();
    console.log('\n🎉 初始化完成！\n');

    // 打印库中真实存在的演示账号（兼容曾经用 user_init.sql 初始化过的库）
    const [accounts] = await conn.query(
      'SELECT id, username, nickname FROM sys_user WHERE id IN (1, 2, 3) ORDER BY id',
    );
    console.log('测试账号（密码统一 123456）：');
    accounts.forEach((u) => {
      const desc = u.id === 1 ? '超级管理员（全部数据）' : u.id === 2 ? '车间主管' : '操作工（仅本人数据）';
      console.log(`  ${u.username.padEnd(12)} → ${desc}`);
    });
    console.log('');
  } catch (e) {
    await conn.rollback();
    console.error('❌ 初始化失败:', e.message);
    throw e;
  } finally {
    conn.release();
    await pool.end();
  }
}

run().catch(() => process.exit(1));
