-- ============================================================
-- MES 扩展模块表结构（物料 / 生产报工）
-- 执行方式：mysql -uroot -p rbac_abac_demo < server/sql/mes_schema.sql
-- 也可以直接在 Navicat / DataGrip 里整段执行
-- ============================================================

-- ------------------------------------------------------------
-- 物料主数据 mes_material
-- 学习点：主数据表通常全局共享，不做数据权限；只做状态、唯一编码等基础约束
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `mes_material` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `material_code` varchar(50) NOT NULL COMMENT '物料编码，全局唯一',
  `material_name` varchar(100) NOT NULL COMMENT '物料名称',
  `spec` varchar(100) DEFAULT NULL COMMENT '规格型号',
  `unit` varchar(20) DEFAULT NULL COMMENT '计量单位：件/个/kg',
  `category` varchar(50) DEFAULT NULL COMMENT '物料分类',
  `stock_qty` int NOT NULL DEFAULT '0' COMMENT '当前库存',
  `safety_stock` int NOT NULL DEFAULT '0' COMMENT '安全库存，低于该值产生预警',
  `status` tinyint NOT NULL DEFAULT '1' COMMENT '1启用 0停用',
  `create_by` bigint DEFAULT NULL COMMENT '创建人 user_id',
  `create_time` datetime DEFAULT CURRENT_TIMESTAMP,
  `update_time` datetime DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  `deleted` tinyint NOT NULL DEFAULT '0' COMMENT '逻辑删除',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_material_code` (`material_code`),
  KEY `idx_material_name` (`material_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='MES 物料主数据';

-- ------------------------------------------------------------
-- 生产报工 mes_production_report
-- 学习点：
--   1. 业务单据通过 work_order_id 关联工单，同时冗余 dept_id；
--      dept_id 冗余是为了数据权限过滤时不必每次都 JOIN 工单表。
--   2. status 是典型的状态机：0待审核 -> 1已通过 / 2已驳回。
--   3. 审核时用事务 + SELECT ... FOR UPDATE 防止并发重复审核。
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `mes_production_report` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `report_no` varchar(50) NOT NULL COMMENT '报工单号，服务端生成',
  `work_order_id` bigint NOT NULL COMMENT '关联工单 mes_work_order.id',
  `report_qty` int NOT NULL COMMENT '本次报工数量',
  `qualified_qty` int NOT NULL DEFAULT '0' COMMENT '合格数量',
  `defect_qty` int NOT NULL DEFAULT '0' COMMENT '不良数量',
  `report_date` date NOT NULL COMMENT '报工日期',
  `status` tinyint NOT NULL DEFAULT '0' COMMENT '0待审核 1已通过 2已驳回',
  `dept_id` bigint NOT NULL COMMENT '所属车间，冗余自工单，用于数据权限',
  `remark` varchar(255) DEFAULT NULL COMMENT '报工备注',
  `audit_by` bigint DEFAULT NULL COMMENT '审核人 user_id',
  `audit_time` datetime DEFAULT NULL COMMENT '审核时间',
  `audit_remark` varchar(255) DEFAULT NULL COMMENT '审核意见',
  `create_by` bigint DEFAULT NULL COMMENT '创建人 user_id',
  `create_time` datetime DEFAULT CURRENT_TIMESTAMP,
  `deleted` tinyint NOT NULL DEFAULT '0' COMMENT '逻辑删除',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_report_no` (`report_no`),
  KEY `idx_report_work_order` (`work_order_id`),
  KEY `idx_report_date` (`report_date`),
  KEY `idx_report_dept` (`dept_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='MES 生产报工';

-- ------------------------------------------------------------
-- 迁移：dept_id 由可空改为 NOT NULL
-- CREATE TABLE IF NOT EXISTS 不会修改已存在的列，老库重跑本文件时靠下面两步补齐（可重复执行）
-- ------------------------------------------------------------
-- 1) 先把历史脏数据按工单回填
UPDATE mes_production_report r
JOIN mes_work_order wo ON r.work_order_id = wo.id
SET r.dept_id = wo.dept_id
WHERE r.dept_id IS NULL;

-- 2) 再改列为 NOT NULL；若仍有 NULL（说明关联工单本身也没有 dept_id）会在此报错，需先人工处理
ALTER TABLE `mes_production_report`
  MODIFY COLUMN `dept_id` bigint NOT NULL COMMENT '所属车间，冗余自工单，用于数据权限';
