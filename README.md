# RBAC / ABAC 权限管理演示（MES）

一个用于学习 **RBAC 功能权限 + 数据权限（data_scope）** 的全栈示例项目：后端 Express + MySQL，前端 Vue 3 + Element Plus，业务侧以 MES 的工单、物料、生产报工、生产看板为载体。

- 功能权限：用户 → 角色 → 菜单/按钮，后端 `requirePerms` 校验，前端动态菜单 + `v-perm` 指令
- 数据权限：5 种 `data_scope` 动态翻译成 SQL `WHERE` 条件，多角色取并集
- 并发控制：报工审核使用事务 + `SELECT ... FOR UPDATE`，锁冲突统一返回 409
- 认证：JWT + `token_version`，登出/重置密码即吊销该用户全部旧 token

## 技术栈

| 层 | 技术 |
| --- | --- |
| 后端 | Node.js、Express 5、MySQL 8、mysql2、jsonwebtoken、bcryptjs、express-validator |
| 前端 | Vue 3、Vite 6、Element Plus、Pinia、Vue Router 4、Axios |

## 目录结构

```text
rbac-abac-demo/
├── server/
│   ├── app.js                 # 入口与路由挂载
│   ├── config/db.js           # mysql2 连接池 + query/queryOne
│   ├── middleware/
│   │   ├── auth.js            # JWT 鉴权、requirePerms、token_version
│   │   ├── dataScope.js       # data_scope → SQL 条件
│   │   └── error.js           # 全局错误处理（唯一键/锁超时/死锁）
│   ├── controllers/           # 参数接收与响应
│   ├── service/               # 业务与 SQL
│   ├── routes/                # 按模块拆分路由
│   ├── sql/
│   │   ├── base_schema.sql    # 基础表：sys_* + mes_work_order
│   │   ├── mes_schema.sql     # MES 扩展表：物料、生产报工
│   │   ├── init.js            # 写入演示数据（可重复执行）
│   │   └── user_init.sql      # 早期手工演示数据（可选）
│   └── test/rbac_test.js      # 三账号权限验证脚本
└── web/
    ├── src/api/               # 接口封装
    ├── src/stores/user.js     # 用户、角色、perms、菜单
    ├── src/router/index.js    # 路由与权限守卫
    ├── src/directives/permission.js  # v-perm 按钮级权限
    └── src/views/             # 登录、系统管理、MES、看板
```

## 快速开始

### 环境要求

- Node.js >= 20.11（`web/vite.config.js` 使用了 `import.meta.dirname`）
- MySQL >= 8.0

### 1. 初始化数据库

```bash
mysql -uroot -p -e "CREATE DATABASE IF NOT EXISTS rbac_abac_demo DEFAULT CHARSET utf8mb4;"
mysql -uroot -p rbac_abac_demo < server/sql/base_schema.sql
mysql -uroot -p rbac_abac_demo < server/sql/mes_schema.sql

cd server
npm install
node sql/init.js
```

`init.js` 会写入部门、角色、菜单、用户以及示例工单/物料/报工数据，可重复执行。

### 2. 配置后端环境变量

在 `server/` 下创建 `.env`（该文件已被 `.gitignore` 忽略，不会提交）：

```dotenv
PORT=3000

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=rbac_abac_demo

JWT_SECRET=please_change_this_secret
JWT_EXPIRES_IN=24h
```

### 3. 启动后端

```bash
cd server
node app.js
```

服务地址 `http://localhost:3000`，健康检查：`GET /api/health`。

### 4. 启动前端

```bash
cd web
npm install
npm run dev
```

访问 `http://localhost:5175`，开发服务器会把 `/api` 代理到 `http://localhost:3000`。

## 演示账号

密码统一为 `123456`（由 `sql/init.js` 写入）：

| 账号 | 角色 | 数据范围 |
| --- | --- | --- |
| `admin` | 超级管理员 | 全部数据 |
| `supervisor` | 车间主管 | 本部门及下级部门 |
| `worker` | 操作工 | 仅本人创建 |

## 权限模型

### 功能权限（RBAC）

权限以字符串形式挂在菜单上，如 `sys:workorder:list`、`mes:report:audit`。

- 登录后 `GET /api/auth/profile` 返回用户、角色、`perms` 与菜单树
- 后端路由通过 `requirePerms('xxx')` / `requireAnyPerms(...)` 拦截
- 前端根据 `perms` 生成可见菜单，按钮使用 `v-perm="'sys:user:add'"` 控制
- `sys_user.id = 1` 的超级管理员直接放行

### 数据权限（data_scope）

| 值 | 含义 | 生成的 SQL 条件 |
| --- | --- | --- |
| 1 | 全部数据 | 不追加条件 |
| 2 | 本部门及下级 | `dept_id IN (...)`（递归子部门）+ `create_by = 当前用户` |
| 3 | 本部门 | `dept_id = 本部门` + `create_by = 当前用户` |
| 4 | 仅本人 | `create_by = 当前用户` |
| 5 | 自定义部门 | `dept_id IN (sys_role_dept 中绑定的部门)` |

多个角色取并集，最终形如：

```sql
AND (dept_id IN (?, ?) OR create_by = ?)
```

要点：

- 过滤直接拼进 SQL `WHERE`，不区分「数据不存在」和「无权限」，避免越权枚举
- 列表、详情、统计看板都套用同一套范围；写操作额外校验目标部门是否在可见范围内
- 业务单据冗余 `dept_id`，避免每次过滤都 JOIN 工单表

请求链路：

```text
请求 → auth（JWT + token_version）→ requirePerms（功能权限）→ Service
     → buildDataScopeSql（数据权限）→ SQL
```

## 核心接口

所有接口统一返回 `{ code, message, data }`，`code = 0` 表示成功。

| 模块 | 方法与路径 | 说明 |
| --- | --- | --- |
| 认证 | `POST /api/auth/login` | 登录 |
| 认证 | `POST /api/auth/logout` | 登出（token_version++） |
| 认证 | `GET /api/auth/profile` | 用户信息 / 角色 / perms / 菜单树 |
| 用户 | `GET/POST/PUT/DELETE /api/sys/user/...` | 分页、详情、增删改、重置密码 |
| 角色 | `GET/POST/PUT/DELETE /api/sys/role/...` | 角色与 data_scope 管理 |
| 菜单 | `GET /api/sys/menu/tree`、`/list` 等 | 菜单树与增删改 |
| 部门 | `GET /api/sys/dept/tree` 等 | 部门树与增删改 |
| 工单 | `GET /api/mes/workorder/page` 等 | 工单分页与 CRUD |
| 物料 | `GET /api/mes/material/page` 等 | 物料主数据与库存 |
| 报工 | `GET /api/mes/report/page`、`POST /api/mes/report/:id/audit` | 报工与审核 |
| 看板 | `GET /api/mes/dashboard/overview` 等 | 总览、车间产量、趋势、报工状态、低库存 |

## 自动化验证

先启动后端，再执行：

```bash
cd server
node test/rbac_test.js
```

脚本会用三个账号验证登录、功能权限（403）和数据可见范围。脚本内使用的是早期演示账号 `admin / leaderA / workerA`；如果数据库由当前 `init.js` 初始化，请先把脚本中的账号密码改为 `admin / supervisor / worker`。

## 设计说明

- **软删除**：业务表统一使用 `deleted` 字段，查询默认 `deleted = 0`
- **报工状态机**：`0 待审核 → 1 已通过 / 2 已驳回`，只有待审核状态允许审核和删除
- **并发审核**：事务内 `SELECT ... FOR UPDATE` 锁行，`ER_LOCK_WAIT_TIMEOUT` / `ER_LOCK_DEADLOCK` 统一映射为 409
- **数据完整性**：`mes_production_report.dept_id` 为 `NOT NULL`，由关联工单冗余写入，避免权限过滤时数据静默消失
- **安全**：密码使用 bcrypt 存储；`.env`、`node_modules/`、`web/dist/` 均不会提交到仓库

## License

ISC
