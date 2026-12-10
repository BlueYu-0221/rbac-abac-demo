require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { errorHandler, notFound } = require('./middleware/error');
const { client: redisClient, initRedis, closeRedis } = require('./config/redis');

const app = express();

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// 请求日志（开发用）
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({
    code: 0,
    message: 'ok',
    data: { time: new Date().toISOString(), redis: redisClient.isReady ? 'up' : 'down' },
  });
});

// 路由
app.use('/api/auth', require('./routes/auth'));
app.use('/api/sys/user', require('./routes/user'));
app.use('/api/sys/role', require('./routes/role'));
app.use('/api/sys/menu', require('./routes/menu'));
app.use('/api/sys/dept', require('./routes/dept'));
app.use('/api/mes/workorder', require('./routes/workOrder'));
app.use('/api/mes/material', require('./routes/material'));
app.use('/api/mes/report', require('./routes/report'));
app.use('/api/mes/dashboard', require('./routes/mesDashboard'));

app.use(notFound);
app.use(errorHandler);

const PORT = Number(process.env.PORT || 3000);

// 先连 Redis（连不上也能启动，权限校验会自动回退查库），再开始监听
initRedis().finally(() => {
  app.listen(PORT, () => {
    console.log(`\n🚀 RBAC-ABAC Demo Server running on http://localhost:${PORT}`);
    console.log(`   Health:  GET  http://localhost:${PORT}/api/health`);
    console.log(`   Login:   POST http://localhost:${PORT}/api/auth/login`);
    console.log(`   Admin:   admin / 123456  (请先执行 sql/init.js 初始化数据)\n`);
  });
});

// 退出时顺手关闭 Redis 连接
process.on('SIGINT', async () => {
  await closeRedis();
  process.exit(0);
});
