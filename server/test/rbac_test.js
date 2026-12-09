/**
 * 自动测试脚本：三账号登录 + 功能权限 + 数据权限
 *   cd server && node test/rbac_test.js
 */
const BASE = 'http://localhost:3000';

async function post(url, body, token) {
  const r = await fetch(BASE + url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(body),
  });
  return r.json();
}
async function get(url, token) {
  const r = await fetch(BASE + url, { headers: { Authorization: 'Bearer ' + token } });
  return r.json();
}
async function del(url, token) {
  const r = await fetch(BASE + url, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } });
  return r.json();
}

async function test() {
  const accounts = [
    { name: 'admin', user: 'admin', pwd: 'admin123', expectedScope: 1 },
    { name: 'leaderA', user: 'leaderA', pwd: 'admin123', expectedScope: 3 },
    { name: 'workerA', user: 'workerA', pwd: 'admin123', expectedScope: 4 },
  ];

  for (const acc of accounts) {
    console.log(`\n========== ${acc.name} ==========`);
    const login = await post('/api/auth/login', { username: acc.user, password: acc.pwd });
    if (login.code !== 0) { console.log('❌ 登录失败:', login); continue; }
    const token = login.data.token;

    const profile = await get('/api/auth/profile', token);
    const perms = profile.data.perms;
    const roles = profile.data.roles;
    const dataScope = roles[0]?.dataScope;
    console.log(`  roles: ${roles.map((r) => `${r.roleName}[scope=${r.dataScope}]`).join(', ')}`);
    console.log(`  perms: ${perms.join(', ')}`);
    console.log(`  ✅ 登录成功，数据范围 scope=${dataScope} (期望 ${acc.expectedScope})`);

    // 工单列表
    const page = await get('/api/mes/workorder/page', token);
    const items = page.data.list;
    console.log(`\n  📋 工单列表 (${page.data.total} 条):`);
    items.forEach((x) => console.log(`    ${x.order_no} | dept=${x.dept_name}(${x.dept_id}) | creator=${x.create_by_name}(${x.create_by})`));

    // 数据权限断言：不绑具体条数，按可见范围语义校验
    const userDeptMap = { admin: 1, leaderA: 2, workerA: 2 };
    const userIdMap = { admin: 1, leaderA: 2, workerA: 3 };
    const selfId = userIdMap[acc.name];

    if (acc.name === 'admin') {
      if (page.data.total > 0 && items.every((x) => x.dept_id != null)) {
        console.log(`  ✅ admin 看到全部 ${page.data.total} 条（无范围限制）`);
      } else {
        console.log(`  ❌ admin 应看到全部数据，实际 total=${page.data.total}`);
      }
    } else if (acc.name === 'leaderA') {
      // scope=2：本部门(2)及子部门(3/4)，外加本人创建的数据
      const inScope = items.every((x) => [2, 3, 4].includes(x.dept_id) || x.create_by === selfId);
      const ok = inScope && page.data.total > 0;
      if (ok) console.log(`  ✅ leaderA 看到本部门及下级 + 本人创建的 ${page.data.total} 条`);
      else console.log(`  ❌ leaderA 数据范围越界，实际 total=${page.data.total}`);
    } else if (acc.name === 'workerA') {
      const allMine = items.every((x) => x.create_by === selfId);
      if (allMine && page.data.total > 0) console.log(`  ✅ workerA 仅看到自己(${selfId})创建的 ${page.data.total} 条`);
      else console.log(`  ❌ workerA 应仅见 create_by=${selfId} 的数据，实际 total=${page.data.total}`);
    }

    // 功能权限断言
    if (acc.name === 'leaderA') {
      const r = await del('/api/mes/workorder/1', token);
      if (r.code === 403) console.log('  ✅ leaderA 无 delete 功能 → 403');
      else console.log('  ❌ leaderA 不应能删除:', r);
    }
    if (acc.name === 'workerA') {
      const r = await post('/api/mes/workorder', { orderNo: 'WO-X', productName: 'X', deptId: 2 }, token);
      if (r.code === 403) console.log('  ✅ workerA 无 add 功能 → 403');
      else console.log('  ❌ workerA 不应能新增:', r);
    }
  }
  console.log('\n🎯 测试完成');
}

test().catch((e) => { console.error(e); process.exit(1); });
