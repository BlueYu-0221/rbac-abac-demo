const { query } = require('../config/db');
const { getJSON, setJSON, del, delByPattern } = require('../config/redis');

/**
 * 权限缓存（cache-aside 旁路缓存）
 *
 * 思路就三步：
 *   1. 先问 Redis 要这个人的「权限码清单」
 *   2. Redis 没有 → 查一次数据库，顺手写回 Redis（带过期时间）
 *   3. 权限变更时，把对应缓存删掉，下次请求自然重新加载
 *
 * 缓存内容示例（key: rbac:perms:user:3）：
 *   ["mes:workorder:list","mes:workorder:add","mes:report:list"]
 */

const TTL = Number(process.env.PERM_CACHE_TTL || 600); // 默认 10 分钟
const KEY_PREFIX = 'rbac:perms:user:';

const cacheKey = (userId) => `${KEY_PREFIX}${userId}`;

// 取用户权限码列表：缓存优先
async function getPerms(userId) {
  const key = cacheKey(userId);

  const cached = await getJSON(key);
  if (cached !== null) return cached;

  const rows = await query(
    `SELECT DISTINCT m.perms
     FROM sys_user_role ur
     JOIN sys_role_menu rm ON ur.role_id = rm.role_id
     JOIN sys_menu m ON rm.menu_id = m.id
     WHERE ur.user_id = ? AND m.perms IS NOT NULL AND m.deleted = 0`,
    [userId],
  );
  const perms = rows.map((r) => r.perms);

  const saved = await setJSON(key, perms, TTL);
  console.log(
    `[perm-cache] 未命中，回查数据库 user=${userId}，${saved ? '已写入 Redis' : 'Redis 不可用，仅本次生效'}`,
  );
  return perms;
}

// 用户的角色变了 → 只清这个人的
async function invalidateUser(userId) {
  const n = await del(cacheKey(userId));
  console.log(`[perm-cache] 用户 ${userId} 权限变更，已清缓存 ${n} 条`);
}

// 角色本身变了（菜单、状态等）→ 清掉所有属于该角色的用户
async function invalidateRole(roleId) {
  const users = await query('SELECT user_id FROM sys_user_role WHERE role_id = ?', [roleId]);
  if (!users.length) return;
  const n = await del(users.map((u) => cacheKey(u.user_id)));
  console.log(`[perm-cache] 角色 ${roleId} 变更，已清 ${users.length} 个用户的缓存`);
}

// 菜单权限点变了 → 影响面不确定，直接全清（代价小，一致性别出问题）
async function invalidateAll() {
  const n = await delByPattern(`${KEY_PREFIX}*`);
  console.log(`[perm-cache] 菜单变更，已清全部权限缓存 ${n} 条`);
}

module.exports = { getPerms, invalidateUser, invalidateRole, invalidateAll };
