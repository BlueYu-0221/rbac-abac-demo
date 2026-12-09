-- 清空旧数据 + 插入用户手动 SQL 里的演示数据
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE mes_work_order;
TRUNCATE TABLE sys_role_dept;
TRUNCATE TABLE sys_role_menu;
TRUNCATE TABLE sys_user_role;
TRUNCATE TABLE sys_menu;
TRUNCATE TABLE sys_user;
TRUNCATE TABLE sys_role;
TRUNCATE TABLE sys_dept;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. 部门 sys_dept
INSERT INTO sys_dept(id,parent_id,dept_name,sort,status,deleted) VALUES
(1,0,'总厂',1,1,0),
(2,1,'车间A',1,1,0),
(3,1,'车间B',2,1,0);

-- 2. 角色 sys_role
-- data_scope：1全部 2本部门及下级 3本部门 4本人 5自定义
INSERT INTO sys_role(id,role_name,role_code,data_scope,status,deleted) VALUES
(1,'超级管理员','super_admin',1,1,0),
(2,'车间主管','workshop_admin',3,1,0),
(3,'操作工','operator',4,1,0);

-- 3. 用户 sys_user
INSERT INTO sys_user(id,username,password,nickname,dept_id,status,deleted) VALUES
(1,'admin','$2a$10$7JB720yubVSZvUI0rEqK/.VqGOZTH.ulu33dHOiBE8ByOhJIrdAu2','超级管理员',1,1,0),
(2,'leaderA','$2a$10$7JB720yubVSZvUI0rEqK/.VqGOZTH.ulu33dHOiBE8ByOhJIrdAu2','A车间主管',2,1,0),
(3,'workerA','$2a$10$7JB720yubVSZvUI0rEqK/.VqGOZTH.ulu33dHOiBE8ByOhJIrdAu2','操作工小张',2,1,0);

-- 4. 用户角色 sys_user_role
INSERT INTO sys_user_role(user_id,role_id) VALUES
(1,1),
(2,2),
(3,3);

-- 5. 菜单&权限 sys_menu
INSERT INTO sys_menu(id,parent_id,menu_name,menu_type,perms,path,component,sort,status,deleted) VALUES
(1,0,'工单管理',1,NULL,'/mes/workorder','@/views/mes/workorder',1,1,0),
(2,1,'工单列表',1,'sys:workorder:list','/mes/workorder/list','@/views/mes/workorder/list',1,1,0),
(3,1,'新增工单',2,'sys:workorder:add',NULL,NULL,2,1,0),
(4,1,'编辑工单',2,'sys:workorder:edit',NULL,NULL,3,1,0),
(5,1,'删除工单',2,'sys:workorder:delete',NULL,NULL,4,1,0);

-- 6. 角色菜单 sys_role_menu
-- super_admin：全部
INSERT INTO sys_role_menu(role_id,menu_id) VALUES
(1,1),(1,2),(1,3),(1,4),(1,5),
-- workshop_admin：可以看列表、新增、编辑，不能删
(2,1),(2,2),(2,3),(2,4),
-- operator：只能看列表，不能增删改
(3,1),(3,2);

-- 7. mes_work_order 测试工单数据
INSERT INTO mes_work_order (order_no, product_name, dept_id, create_by) VALUES
('WO20261124001', '电机定子', 2, 1),
('WO20261124002', '电机转子', 2, 2),
('WO20261124003', '端盖外壳', 2, 3),
('WO20261124004', '接线盒', 3, 1),
('WO20261124005', '冷却风扇', 3, 1);
