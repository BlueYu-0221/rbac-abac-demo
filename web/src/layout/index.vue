<template>
  <div class="layout">
    <aside class="sidebar" :class="{ collapsed }">
      <div class="brand">
        <div class="brand-logo">R</div>
        <div v-show="!collapsed" class="brand-text">
          <strong>RBAC 权限平台</strong>
          <span>Vue 3 · Element Plus</span>
        </div>
      </div>

      <el-scrollbar class="nav-scroll">
        <el-menu
          :default-active="route.path"
          :collapse="collapsed"
          :collapse-transition="false"
          background-color="transparent"
          text-color="#a9b6cc"
          active-text-color="#ffffff"
          router
          class="nav-menu"
        >
          <el-menu-item index="/dashboard">
            <el-icon><Odometer /></el-icon>
            <template #title>工作台</template>
          </el-menu-item>

          <template v-for="item in navMenus" :key="item.key">
            <el-sub-menu v-if="item.children?.length" :index="item.key">
              <template #title>
                <el-icon><component :is="getIcon(item.icon)" /></el-icon>
                <span>{{ item.title }}</span>
              </template>
              <el-menu-item
                v-for="child in item.children"
                :key="child.path"
                :index="child.path"
              >
                <el-icon><component :is="getIcon(child.icon)" /></el-icon>
                <template #title>{{ child.title }}</template>
              </el-menu-item>
            </el-sub-menu>

            <el-menu-item v-else :index="item.path">
              <el-icon><component :is="getIcon(item.icon)" /></el-icon>
              <template #title>{{ item.title }}</template>
            </el-menu-item>
          </template>
        </el-menu>
      </el-scrollbar>

      <div class="sidebar-footer">
        <div class="scope-dot"></div>
        <span v-show="!collapsed">{{ currentScopeText }}</span>
      </div>
    </aside>

    <div class="main">
      <header class="topbar">
        <div class="topbar-left">
          <el-button text class="collapse-btn" @click="collapsed = !collapsed">
            <el-icon :size="20">
              <Expand v-if="collapsed" />
              <Fold v-else />
            </el-icon>
          </el-button>
          <el-breadcrumb separator="/">
            <el-breadcrumb-item :to="{ path: '/dashboard' }">首页</el-breadcrumb-item>
            <el-breadcrumb-item v-if="route.meta.group">{{ route.meta.group }}</el-breadcrumb-item>
            <el-breadcrumb-item>{{ route.meta.title }}</el-breadcrumb-item>
          </el-breadcrumb>
        </div>

        <div class="topbar-right">
          <el-tag :type="scopeTag.type" effect="light" round class="scope-tag">
            数据范围：{{ scopeTag.label }}
          </el-tag>

          <el-dropdown trigger="click" @command="handleCommand">
            <div class="user-chip">
              <el-avatar :size="32" class="avatar">{{ avatarText }}</el-avatar>
              <div class="user-meta">
                <strong>{{ store.user?.nickname || store.user?.username }}</strong>
                <span>{{ roleNames }}</span>
              </div>
              <el-icon><ArrowDown /></el-icon>
            </div>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="profile">个人中心</el-dropdown-item>
                <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </header>

      <main class="content">
        <router-view v-slot="{ Component }">
          <transition name="fade-slide" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </main>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { dataScopeLabel, dataScopeColor } from '@/utils/tree'

const route = useRoute()
const router = useRouter()
const store = useUserStore()
const collapsed = ref(false)

const iconMap = {
  setting: 'Setting',
  tool: 'Tools',
  system: 'Setting',
  user: 'User',
  role: 'Avatar',
  menu: 'Menu',
  dept: 'OfficeBuilding',
  dashboard: 'Odometer',
  mes: 'Tools',
  workorder: 'Tickets',
  box: 'Box',
  document: 'Document',
  'data-line': 'DataLine',
}

const getIcon = (icon) => iconMap[icon] || 'Grid'

const routeExists = (path) => {
  if (!path) return false
  const resolved = router.resolve(path)
  return resolved.matched.length > 0 && resolved.name !== 'NotFound'
}

const navMenus = computed(() => {
  const result = []
  const existingPaths = new Set()
  ;(store.menus || []).forEach((root) => {
    const children = (root.children || [])
      .filter((child) => child.path && routeExists(child.path))
      .map((child) => {
        existingPaths.add(child.path)
        return {
          title: child.menu_name,
          path: child.path,
          icon: child.icon,
        }
      })

    if (children.length) {
      result.push({
        key: `group-${root.id}`,
        title: root.menu_name,
        icon: root.icon,
        children,
      })
    } else if (root.path && routeExists(root.path)) {
      existingPaths.add(root.path)
      result.push({
        key: `menu-${root.id}`,
        title: root.menu_name,
        path: root.path,
        icon: root.icon,
      })
    }
  })

  // 菜单数据不完整时，为拥有权限的账号补齐管理页面入口
  const fallbackLinks = [
    { title: '用户管理', path: '/system/user', icon: 'user', perm: 'sys:user:list' },
    { title: '角色管理', path: '/system/role', icon: 'role', perm: 'sys:role:list' },
    { title: '菜单管理', path: '/system/menu', icon: 'menu', perm: 'sys:menu:list' },
    { title: '部门管理', path: '/system/dept', icon: 'dept', perm: 'sys:dept:list' },
  ].filter((item) => !existingPaths.has(item.path) && store.hasPerm(item.perm))

  if (fallbackLinks.length) {
    result.push({
      key: 'fallback-system',
      title: '系统管理',
      icon: 'setting',
      children: fallbackLinks,
    })
  }

  return result
})

const scopeTag = computed(() => {
  const minScope = store.roles.length
    ? Math.min(...store.roles.map((r) => Number(r.dataScope) || 4))
    : 4
  return { label: dataScopeLabel(minScope), type: dataScopeColor(minScope), value: minScope }
})

const currentScopeText = computed(() => `数据范围：${scopeTag.value.label}`)

const roleNames = computed(() =>
  store.roles.length ? store.roles.map((r) => r.roleName).join(' / ') : '未分配角色',
)

const avatarText = computed(() => {
  const name = store.user?.nickname || store.user?.username || 'U'
  return name.slice(0, 1).toUpperCase()
})

async function handleCommand(command) {
  if (command === 'profile') {
    router.push('/profile')
    return
  }
  if (command === 'logout') {
    try {
      await ElMessageBox.confirm('确认退出当前账号？', '提示', {
        type: 'warning',
        confirmButtonText: '退出',
        cancelButtonText: '取消',
      })
    } catch (e) {
      return
    }
    await store.logout()
    router.replace('/login')
  }
}
</script>

<style scoped>
.layout {
  display: flex;
  height: 100vh;
  overflow: hidden;
}

.sidebar {
  width: 236px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: linear-gradient(180deg, #101a2e 0%, #0c1424 100%);
  color: #fff;
  transition: width 0.2s ease;
}

.sidebar.collapsed {
  width: 68px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 68px;
  padding: 0 18px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  overflow: hidden;
}

.brand-logo {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border-radius: 10px;
  background: linear-gradient(135deg, #4f7cff, #8b5cf6);
  display: grid;
  place-items: center;
  font-weight: 700;
  font-size: 18px;
  box-shadow: 0 4px 14px rgba(79, 124, 255, 0.4);
}

.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.3;
  white-space: nowrap;
}

.brand-text strong {
  font-size: 14px;
  letter-spacing: 0.4px;
}

.brand-text span {
  font-size: 11px;
  color: #7d8ca8;
}

.nav-scroll {
  flex: 1;
  padding: 10px 8px;
}

.nav-menu {
  border-right: none;
}

.nav-menu :deep(.el-menu-item),
.nav-menu :deep(.el-sub-menu__title) {
  height: 44px;
  line-height: 44px;
  border-radius: 9px;
  margin: 4px 2px;
  font-size: 14px;
}

.nav-menu :deep(.el-menu-item:hover),
.nav-menu :deep(.el-sub-menu__title:hover) {
  background: var(--app-sidebar-active) !important;
  color: #fff !important;
}

.nav-menu :deep(.el-menu-item.is-active) {
  background: linear-gradient(90deg, #3563e9, #4b7bf5) !important;
  box-shadow: 0 6px 16px rgba(53, 99, 233, 0.35);
}

.nav-menu :deep(.el-sub-menu .el-menu-item) {
  min-width: auto;
  padding-left: 46px !important;
  height: 40px;
  line-height: 40px;
  font-size: 13.5px;
}

.sidebar-footer {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 46px;
  padding: 0 20px;
  font-size: 12px;
  color: #7d8ca8;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  white-space: nowrap;
  overflow: hidden;
}

.scope-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #22c55e;
  box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.16);
  flex-shrink: 0;
}

.main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.topbar {
  height: 64px;
  flex-shrink: 0;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px 0 10px;
  border-bottom: 1px solid #eceff5;
}

.topbar-left,
.topbar-right {
  display: flex;
  align-items: center;
  gap: 14px;
}

.collapse-btn {
  padding: 6px;
  color: #4b5563;
}

.scope-tag {
  font-size: 12px;
}

.user-chip {
  display: flex;
  align-items: center;
  gap: 9px;
  cursor: pointer;
  padding: 4px 6px;
  border-radius: 10px;
  transition: background 0.15s;
}

.user-chip:hover {
  background: #f3f5fa;
}

.avatar {
  background: linear-gradient(135deg, #3563e9, #8b5cf6);
  color: #fff;
  font-weight: 600;
}

.user-meta {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}

.user-meta strong {
  font-size: 13px;
  color: #1f2937;
}

.user-meta span {
  font-size: 11px;
  color: #8a94a6;
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.content {
  flex: 1;
  overflow: auto;
  padding: 20px;
}

.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.fade-slide-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.fade-slide-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (max-width: 960px) {
  .sidebar {
    width: 68px;
  }
  .brand-text,
  .sidebar-footer span {
    display: none;
  }
  .scope-tag {
    display: none;
  }
  .user-meta {
    display: none;
  }
  .content {
    padding: 14px;
  }
}
</style>
