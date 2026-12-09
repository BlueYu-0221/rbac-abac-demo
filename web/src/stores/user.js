import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import * as authApi from '@/api/auth'
import { TOKEN_KEY } from '@/api/request'

export const useUserStore = defineStore('user', () => {
  const token = ref(localStorage.getItem(TOKEN_KEY) || '')
  const user = ref(null)
  const roles = ref([])
  const perms = ref([])
  const menus = ref([])
  const loaded = ref(false)

  const isSuperAdmin = computed(() => user.value?.id === 1)

  function setToken(value) {
    token.value = value || ''
    if (value) localStorage.setItem(TOKEN_KEY, value)
    else localStorage.removeItem(TOKEN_KEY)
  }

  async function login(credentials) {
    const data = await authApi.login(credentials)
    setToken(data.token)
    user.value = data.user
    await fetchProfile()
    return data
  }

  async function fetchProfile() {
    const data = await authApi.getProfile()
    user.value = data.user
    roles.value = data.roles || []
    perms.value = data.perms || []
    menus.value = data.menus || []
    loaded.value = true
    return data
  }

  function hasPerm(perm) {
    if (!perm) return true
    if (isSuperAdmin.value) return true
    const list = Array.isArray(perm) ? perm : [perm]
    return list.some((p) => perms.value.includes(p))
  }

  function reset() {
    setToken('')
    user.value = null
    roles.value = []
    perms.value = []
    menus.value = []
    loaded.value = false
  }

  async function logout() {
    try {
      await authApi.logout()
    } catch (e) {
      // 忽略退出接口异常，前端清理即可
    } finally {
      reset()
    }
  }

  return {
    token,
    user,
    roles,
    perms,
    menus,
    loaded,
    isSuperAdmin,
    login,
    fetchProfile,
    hasPerm,
    logout,
    reset,
  }
})
