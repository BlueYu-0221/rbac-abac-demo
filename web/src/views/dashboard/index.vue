<template>
  <div class="page dashboard">
    <section class="hero">
      <div class="hero-glow"></div>
      <div class="hero-main">
        <p class="hero-date">{{ today }}</p>
        <h1>{{ greeting }}，{{ store.user?.nickname || store.user?.username }}</h1>
        <p class="hero-desc">
          当前登录账号 <b>{{ store.user?.username }}</b>，拥有
          <b>{{ store.roles.length }}</b> 个角色。系统会依据角色数据范围自动过滤业务数据。
        </p>
        <div class="hero-tags">
          <el-tag
            v-for="role in store.roles"
            :key="role.id"
            effect="dark"
            round
            class="role-tag"
          >
            {{ role.roleName }} · {{ dataScopeLabel(role.dataScope) }}
          </el-tag>
          <el-tag v-if="!store.roles.length" type="info" effect="dark" round>未分配角色</el-tag>
        </div>
      </div>
      <div class="hero-side">
        <div class="scope-badge">
          <span>当前生效数据范围</span>
          <strong>{{ currentScope.label }}</strong>
          <small>{{ currentScope.desc }}</small>
        </div>
      </div>
    </section>

    <section class="stat-grid">
      <div v-for="item in stats" :key="item.label" class="stat-card">
        <span class="stat-icon" :style="{ background: item.bg, color: item.color }">
          <el-icon :size="20"><component :is="item.icon" /></el-icon>
        </span>
        <div class="stat-info">
          <strong>{{ item.value }}</strong>
          <span>{{ item.label }}</span>
        </div>
        <span class="stat-hint">{{ item.hint }}</span>
      </div>
    </section>

    <div class="content-grid">
      <section class="page-card scope-card">
        <div class="card-head">
          <div>
            <h2>数据权限模型</h2>
            <p class="page-subtitle">角色上的 data_scope 决定业务数据过滤规则</p>
          </div>
          <el-tag :type="currentScope.color" effect="light" round>{{ currentScope.label }}</el-tag>
        </div>
        <ul class="scope-list">
          <li
            v-for="scope in DATA_SCOPES"
            :key="scope.value"
            :class="{ active: scope.value === currentScope.value }"
          >
            <span class="scope-index" :class="`tone-${scope.color}`">{{ scope.value }}</span>
            <div class="scope-info">
              <strong>
                {{ scope.label }}
                <em v-if="scope.value === currentScope.value">当前</em>
              </strong>
              <p>{{ scope.desc }}</p>
            </div>
          </li>
        </ul>
      </section>

      <section class="page-card">
        <div class="card-head">
          <div>
            <h2>快捷入口</h2>
            <p class="page-subtitle">根据当前账号权限展示可访问页面</p>
          </div>
        </div>
        <div class="quick-grid">
          <button
            v-for="item in quickLinks"
            :key="item.path"
            type="button"
            class="quick-item"
            @click="router.push(item.path)"
          >
            <el-icon :size="18"><component :is="item.icon" /></el-icon>
            <span>{{ item.label }}</span>
            <el-icon class="arrow"><ArrowRight /></el-icon>
          </button>
          <p v-if="!quickLinks.length" class="text-muted empty-tip">暂无可访问的功能菜单</p>
        </div>

        <div class="perm-block">
          <div class="card-head">
            <div>
              <h2>权限标识</h2>
              <p class="page-subtitle">共 {{ store.perms.length }} 个权限点</p>
            </div>
          </div>
          <div class="perm-list">
            <el-tag
              v-for="perm in store.perms.slice(0, 12)"
              :key="perm"
              size="small"
              effect="plain"
              class="perm-tag"
            >
              {{ perm }}
            </el-tag>
            <span v-if="!store.perms.length" class="text-muted empty-tip">暂无权限点</span>
            <span v-else-if="store.perms.length > 12" class="text-muted more">
              等 {{ store.perms.length }} 项
            </span>
          </div>
        </div>
      </section>
    </div>

    <section v-if="canViewWorkOrder" class="page-card">
      <div class="card-head">
        <div>
          <h2>最新工单</h2>
          <p class="page-subtitle">数据已按当前角色数据范围过滤</p>
        </div>
        <el-button text type="primary" @click="router.push('/mes/workorder')">
          查看全部<el-icon class="el-icon--right"><ArrowRight /></el-icon>
        </el-button>
      </div>

      <el-table v-loading="loadingOrders" :data="recentOrders" size="default">
        <el-table-column prop="order_no" label="工单号" min-width="150" />
        <el-table-column prop="product_name" label="产品名称" min-width="200" show-overflow-tooltip />
        <el-table-column prop="dept_name" label="所属车间" min-width="120" />
        <el-table-column prop="create_by_name" label="创建人" min-width="110" />
        <el-table-column prop="create_time" label="创建时间" min-width="170" />
      </el-table>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { pageWorkOrders } from '@/api/workorder'
import { DATA_SCOPES, dataScopeLabel } from '@/utils/tree'

const router = useRouter()
const store = useUserStore()

const loadingOrders = ref(false)
const recentOrders = ref([])
const totalOrders = ref(0)

const today = new Date().toLocaleDateString('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'long',
})

const greeting = computed(() => {
  const hour = new Date().getHours()
  if (hour < 6) return '夜深了'
  if (hour < 12) return '上午好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
})

const currentScope = computed(() => {
  const scope = store.roles.length
    ? Math.min(...store.roles.map((r) => Number(r.dataScope) || 4))
    : 4
  return DATA_SCOPES.find((item) => item.value === scope) || DATA_SCOPES[3]
})

const canViewWorkOrder = computed(() => store.hasPerm('sys:workorder:list'))

const menuCount = computed(() => {
  let count = 0
  const walk = (nodes) => {
    nodes.forEach((node) => {
      if (node.path) count += 1
      if (node.children?.length) walk(node.children)
    })
  }
  walk(store.menus)
  return count
})

const stats = computed(() => [
  {
    label: '我的角色',
    value: store.roles.length,
    hint: '角色决定菜单与数据范围',
    icon: 'Avatar',
    bg: '#eef3ff',
    color: '#3563e9',
  },
  {
    label: '权限点',
    value: store.perms.length,
    hint: '接口与按钮级权限标识',
    icon: 'Key',
    bg: '#f3ecff',
    color: '#8b5cf6',
  },
  {
    label: '可见菜单',
    value: menuCount.value,
    hint: '由角色菜单授权决定',
    icon: 'Menu',
    bg: '#e8f8f1',
    color: '#10b981',
  },
  {
    label: '可见工单',
    value: canViewWorkOrder.value ? totalOrders.value : '—',
    hint: '按数据范围过滤后的总数',
    icon: 'Tickets',
    bg: '#fff5e8',
    color: '#f59e0b',
  },
])

const quickLinks = computed(() => {
  const items = [
    { label: 'MES 工单', path: '/mes/workorder', icon: 'Tickets', perm: 'sys:workorder:list' },
    { label: '物料管理', path: '/mes/material', icon: 'Box', perm: 'mes:material:list' },
    { label: '生产报工', path: '/mes/report', icon: 'Document', perm: 'mes:report:list' },
    { label: '生产看板', path: '/mes/dashboard', icon: 'DataLine', perm: 'mes:dashboard:view' },
    { label: '用户管理', path: '/system/user', icon: 'User', perm: 'sys:user:list' },
    { label: '角色管理', path: '/system/role', icon: 'Avatar', perm: 'sys:role:list' },
    { label: '菜单管理', path: '/system/menu', icon: 'Menu', perm: 'sys:menu:list' },
    { label: '部门管理', path: '/system/dept', icon: 'OfficeBuilding', perm: 'sys:dept:list' },
    { label: '个人中心', path: '/profile', icon: 'UserFilled' },
  ]
  return items.filter((item) => !item.perm || store.hasPerm(item.perm))
})

async function loadOrders() {
  if (!canViewWorkOrder.value) return
  loadingOrders.value = true
  try {
    const data = await pageWorkOrders({ page: 1, pageSize: 5 })
    recentOrders.value = data.list || []
    totalOrders.value = data.total || 0
  } catch (e) {
    recentOrders.value = []
  } finally {
    loadingOrders.value = false
  }
}

onMounted(loadOrders)
</script>

<style scoped>
.hero {
  position: relative;
  display: flex;
  justify-content: space-between;
  gap: 24px;
  padding: 30px 32px;
  border-radius: 16px;
  color: #fff;
  overflow: hidden;
  background: linear-gradient(120deg, #16233c 0%, #1d3566 55%, #2d4f9e 100%);
  box-shadow: 0 12px 30px rgba(22, 35, 60, 0.2);
}

.hero-glow {
  position: absolute;
  width: 420px;
  height: 420px;
  right: -90px;
  top: -180px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(120, 155, 255, 0.5), transparent 65%);
}

.hero-main {
  position: relative;
  z-index: 1;
  min-width: 0;
}

.hero-date {
  margin: 0 0 8px;
  font-size: 12.5px;
  color: #9fb2d6;
  letter-spacing: 0.6px;
}

.hero h1 {
  margin: 0;
  font-size: 26px;
  font-weight: 600;
}

.hero-desc {
  margin: 10px 0 16px;
  font-size: 13px;
  color: #b9c8e6;
  line-height: 1.7;
}

.hero-desc b {
  color: #fff;
  font-weight: 600;
}

.hero-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.role-tag {
  background: rgba(255, 255, 255, 0.14) !important;
  border-color: rgba(255, 255, 255, 0.2) !important;
  color: #e8efff !important;
}

.hero-side {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
}

.scope-badge {
  min-width: 210px;
  padding: 16px 18px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(6px);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.scope-badge span {
  font-size: 12px;
  color: #a9bde0;
}

.scope-badge strong {
  font-size: 20px;
}

.scope-badge small {
  font-size: 11.5px;
  color: #a9bde0;
  line-height: 1.5;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}

.stat-card {
  background: #fff;
  border-radius: 12px;
  padding: 16px;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 12px;
  align-items: center;
  box-shadow: 0 1px 3px rgba(16, 26, 46, 0.06);
}

.stat-icon {
  width: 42px;
  height: 42px;
  border-radius: 11px;
  display: grid;
  place-items: center;
}

.stat-info {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}

.stat-info strong {
  font-size: 22px;
  font-weight: 650;
}

.stat-info span {
  font-size: 12.5px;
  color: #6b7280;
}

.stat-hint {
  grid-column: 1 / -1;
  font-size: 11.5px;
  color: #9aa3b2;
  border-top: 1px dashed #eef1f6;
  padding-top: 10px;
}

.content-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 14px;
}

.card-head h2 {
  margin: 0;
  font-size: 15.5px;
  font-weight: 600;
}

.card-head .page-subtitle {
  margin-top: 4px;
}

.scope-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.scope-list li {
  display: flex;
  gap: 12px;
  padding: 9px 10px;
  border-radius: 9px;
  transition: background 0.15s;
}

.scope-list li.active {
  background: #f2f6ff;
}

.scope-index {
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  border-radius: 7px;
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 600;
}

.tone-danger {
  background: #fdecec;
  color: #e5484d;
}
.tone-warning {
  background: #fff4e5;
  color: #d97706;
}
.tone-primary {
  background: #eaf0ff;
  color: #3563e9;
}
.tone-info {
  background: #eef1f6;
  color: #6b7280;
}
.tone-success {
  background: #e8f8f1;
  color: #0f9f6e;
}

.scope-info strong {
  font-size: 13px;
  display: flex;
  align-items: center;
  gap: 6px;
}

.scope-info em {
  font-style: normal;
  font-size: 10.5px;
  padding: 1px 6px;
  border-radius: 999px;
  background: #3563e9;
  color: #fff;
}

.scope-info p {
  margin: 3px 0 0;
  font-size: 11.5px;
  color: #8a94a6;
}

.quick-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.quick-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 11px 12px;
  border-radius: 9px;
  border: 1px solid #edf0f6;
  background: #fafbfe;
  color: #374151;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
}

.quick-item:hover {
  border-color: #bcd0ff;
  background: #f4f8ff;
  color: #3563e9;
}

.quick-item .arrow {
  margin-left: auto;
  color: #b6c0d1;
}

.perm-block {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px dashed #eef1f6;
}

.perm-list {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
}

.more {
  font-size: 11.5px;
}

.empty-tip {
  font-size: 12.5px;
  margin: 6px 0;
}

@media (max-width: 1180px) {
  .stat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .content-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 860px) {
  .hero {
    flex-direction: column;
    padding: 22px;
  }
  .hero-side {
    align-items: flex-start;
  }
  .scope-badge {
    min-width: 100%;
  }
  .stat-grid {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
