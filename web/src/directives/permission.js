import { useUserStore } from '@/stores/user'

/**
 * v-perm="'sys:user:add'"  或  v-perm="['sys:user:add', 'sys:user:edit']"
 * 无权限时直接移除元素。
 */
export const permission = {
  mounted(el, binding) {
    const store = useUserStore()
    if (!store.hasPerm(binding.value)) {
      el.parentNode?.removeChild(el)
    }
  },
}
