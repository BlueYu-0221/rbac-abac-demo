import { createRouter, createWebHistory } from 'vue-router'
import { useUserStore } from '@/stores/user'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/login/index.vue'),
    meta: { title: '登录', public: true },
  },
  {
    path: '/',
    component: () => import('@/layout/index.vue'),
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/dashboard/index.vue'),
        meta: { title: '工作台' },
      },
      {
        path: 'system/user',
        name: 'SystemUser',
        component: () => import('@/views/system/user/index.vue'),
        meta: { title: '用户管理', group: '系统管理', perm: 'sys:user:list' },
      },
      {
        path: 'system/role',
        name: 'SystemRole',
        component: () => import('@/views/system/role/index.vue'),
        meta: { title: '角色管理', group: '系统管理', perm: 'sys:role:list' },
      },
      {
        path: 'system/menu',
        name: 'SystemMenu',
        component: () => import('@/views/system/menu/index.vue'),
        meta: { title: '菜单管理', group: '系统管理', perm: 'sys:menu:list' },
      },
      {
        path: 'system/dept',
        name: 'SystemDept',
        component: () => import('@/views/system/dept/index.vue'),
        meta: { title: '部门管理', group: '系统管理', perm: 'sys:dept:list' },
      },
      {
        path: 'mes/workorder',
        name: 'MesWorkOrder',
        component: () => import('@/views/mes/workorder/index.vue'),
        meta: { title: '工单列表', group: 'MES 生产', perm: 'sys:workorder:list' },
      },
      {
        path: 'mes/material',
        name: 'MesMaterial',
        component: () => import('@/views/mes/material/index.vue'),
        meta: { title: '物料管理', group: 'MES 生产', perm: 'mes:material:list' },
      },
      {
        path: 'mes/report',
        name: 'MesReport',
        component: () => import('@/views/mes/report/index.vue'),
        meta: { title: '生产报工', group: 'MES 生产', perm: 'mes:report:list' },
      },
      {
        path: 'mes/dashboard',
        name: 'MesDashboard',
        component: () => import('@/views/mes/dashboard/index.vue'),
        meta: { title: '生产看板', group: 'MES 生产', perm: 'mes:dashboard:view' },
      },
      {
        path: 'profile',
        name: 'Profile',
        component: () => import('@/views/profile/index.vue'),
        meta: { title: '个人中心' },
      },
      {
        path: '403',
        name: 'Forbidden',
        component: () => import('@/views/error/403.vue'),
        meta: { title: '无访问权限' },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/views/error/404.vue'),
    meta: { title: '页面不存在', public: true },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach(async (to) => {
  const store = useUserStore()
  document.title = to.meta.title ? `${to.meta.title} · RBAC 权限平台` : 'RBAC 权限平台'

  if (store.token && !store.loaded) {
    try {
      await store.fetchProfile()
    } catch (e) {
      store.reset()
      return { path: '/login', query: { redirect: to.fullPath } }
    }
  }

  if (to.meta.public) {
    if (to.path === '/login' && store.token) return { path: '/' }
    return true
  }

  if (!store.token) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }

  if (to.meta.perm && !store.hasPerm(to.meta.perm)) {
    return { path: '/403' }
  }

  return true
})

export default router
