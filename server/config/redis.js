require('dotenv').config();
const { createClient } = require('redis');

// 本地默认 redis://127.0.0.1:6379，也可以直接用 REDIS_URL 覆盖
const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

const client = createClient({
  url: REDIS_URL,
  socket: {
    // 断线后自动重连：间隔从 200ms 起步，最长 3 秒重试一次
    reconnectStrategy: (retries) => Math.min(200 * (retries + 1), 3000),
  },
});

// Redis 抖动时限流打印，避免日志刷屏
let lastErrorAt = 0;
client.on('error', (e) => {
  const now = Date.now();
  if (now - lastErrorAt > 60_000) {
    lastErrorAt = now;
    console.warn(`[redis] 连接异常，已降级为直接查库: ${e.message}`);
  }
});
client.on('ready', () => console.log(`[redis] 已连接 ${REDIS_URL}`));
client.on('end', () => console.log('[redis] 连接已关闭'));

// 启动时连接；连不上也不影响服务启动（后面所有读写都会安全地跳过缓存）
async function initRedis() {
  if (client.isOpen) return;
  try {
    await client.connect();
  } catch (e) {
    console.warn(`[redis] 启动连接失败，将直接查库: ${e.message}`);
  }
}

async function closeRedis() {
  try {
    if (client.isOpen) await client.quit();
  } catch {
    // 忽略退出异常
  }
}

// ---------- 以下都是「安全版」读写 ----------
// 原则：Redis 出任何问题都返回“没取到”，让上层自然回退到数据库

async function getJSON(key) {
  if (!client.isReady) return null;
  try {
    const raw = await client.get(key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

async function setJSON(key, value, ttlSeconds = 600) {
  if (!client.isReady) return false;
  try {
    await client.set(key, JSON.stringify(value), { EX: Math.max(1, Number(ttlSeconds) || 600) });
    return true;
  } catch {
    return false;
  }
}

// 删除一个或多个 key；返回真正删掉的条数
async function del(keys) {
  if (!client.isReady) return 0;
  const list = Array.isArray(keys) ? keys : [keys];
  if (!list.length) return 0;
  try {
    return await client.del(list);
  } catch {
    return 0;
  }
}

// 按前缀批量删除：用 SCAN 分批扫，不用 KEYS（KEYS 会阻塞 Redis）
async function delByPattern(pattern) {
  if (!client.isReady) return 0;
  let cursor = '0';
  let removed = 0;
  try {
    do {
      const reply = await client.scan(cursor, { MATCH: pattern, COUNT: 100 });
      cursor = String(reply.cursor);
      if (reply.keys.length) removed += await client.del(reply.keys);
    } while (cursor !== '0');
  } catch {
    // 忽略清缓存失败：缓存最多多活一个 TTL
  }
  return removed;
}

module.exports = { client, initRedis, closeRedis, getJSON, setJSON, del, delByPattern };
