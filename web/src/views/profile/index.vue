<template>
  <div class="page">
    <section class="profile-hero page-card">
      <div class="profile-main">
        <el-avatar :size="64" class="profile-avatar">
          {{ (store.user?.nickname || store.user?.username || 'U').slice(0, 1) }}
        </el-avatar>
        <div class="profile-info">
          <h1>
            {{ store.user?.nickname || store.user?.username }}
            <el-tag :type="store.user ? 'success' : 'info'" size="small" effect="light">
              {{ store.user ? '正常' : '未知' }}
            </el-tag>
          </h1>
          <p class="profile-sub">
            账号 {{ store.user?.username }}
            <span class="dot">·</span>
            部门 {{ deptName || '未分配' }}
            <span class="dot">·</span>
            角色 {{ store.roles.length }} 个
          </p>
          <div class="profile-tags">
            <el-tag v-for="role in store.roles" :key="role.id" effect="plain" round>
              {{ role.roleName }}
              <span class="tag-scope">（{{ dataScopeLabel(role.dataScope) }}）</span>
            </el-tag>
            <span v-if="!store.roles.length" class="text-muted">暂未分配角色</span>
          </div>
        </div>
      </div>
      <el-button :icon="Refresh" @click="refresh">刷新信息</el-button>
    </section>

    <div class="profile-grid">
      <section class="page-card">
        <div class="card-head">
          <h2>基本信息</h2>
        </div>
        <el-descriptions :column="1" border>
          <el-descriptions-item label="用户 ID">{{ store.user?.id }}</el-descriptions-item>
          <el-descriptions-item label="登录账号">{{ store.user?.username }}</el-descriptions-item>
          <el-descriptions-item label="昵称">{{ store.user?.nickname || '—' }}</el-descriptions-item>
          <el-descriptions-item label="所属部门">{{ deptName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="邮箱">{{ store.user?.email || '—' }}</el-descriptions-item>
          <el-descriptions-item label="手机号">{{ store.user?.phone || '—' }}</el-descriptions-item>
        </el-descriptions>
      </section>

      <section class="page-card">
        <div class="card-head">
          <h2>角色与数据范围</h2>
          <el-tag :type="currentScope.color" effect="light" round>
            生效范围：{{ currentScope.label }}
          </el-tag>
        </div>
        <el-table :data="store.roles" size="small">
          <el-table-column prop="roleName" label="角色名称" min-width="130" />
          <el-table-column prop="roleCode" label="角色标识" min-width="150">
            <template #default="{ row }">
              <code class="code-text">{{ row.roleCode }}</code>
            </template>
          </el-table-column>
          <el-table-column label="数据范围" min-width="130">
            <template #default="{ row }">
              <el-tag :type="dataScopeColor(row.dataScope)" size="small" effect="light">
                {{ dataScopeLabel(row.dataScope) }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
        <p class="scope-note">
          多个角色时按最宽松的数据范围生效（数字越小范围越大）。
        </p>
      </section>
    </div>

    <section class="page-card">
      <div class="card-head">
        <h2>权限标识</h2>
        <span class="text-muted total-text">共 {{ store.perms.length }} 项</span>
      </div>
      <div class="perm-list">
        <el-tag
          v-for="perm in store.perms"
          :key="perm"
          size="small"
          effect="plain"
          class="perm-tag"
        >
          {{ perm }}
        </el-tag>
        <el-empty v-if="!store.perms.length" description="暂无权限点" :image-size="80" />
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import { useUserStore } from '@/stores/user'
import { deptList } from '@/api/dept'
import { DATA_SCOPES, dataScopeLabel, dataScopeColor } from '@/utils/tree'

const store = useUserStore()
const deptName = ref('')

const currentScope = computed(() => {
  const scope = store.roles.length
    ? Math.min(...store.roles.map((r) => Number(r.dataScope) || 4))
    : 4
  return DATA_SCOPES.find((item) => item.value === scope) || DATA_SCOPES[3]
})

async function loadDept() {
  if (!store.user?.deptId) {
    deptName.value = ''
    return
  }
  try {
    const rows = await deptList()
    deptName.value = rows.find((d) => d.id === store.user.deptId)?.dept_name || ''
  } catch (e) {
    deptName.value = ''
  }
}

async function refresh() {
  await store.fetchProfile()
  await loadDept()
  ElMessage.success('信息已刷新')
}

onMounted(loadDept)
</script>

<style scoped>
.profile-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}

.profile-main {
  display: flex;
  align-items: center;
  gap: 18px;
}

.profile-avatar {
  background: linear-gradient(135deg, #3563e9, #8b5cf6);
  color: #fff;
  font-size: 26px;
  font-weight: 600;
}

.profile-info h1 {
  margin: 0;
  font-size: 21px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.profile-sub {
  margin: 7px 0 10px;
  font-size: 12.5px;
  color: #8a94a6;
}

.dot {
  margin: 0 6px;
  color: #c8cfdb;
}

.profile-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.tag-scope {
  font-size: 11px;
  color: #8a94a6;
}

.profile-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
  gap: 16px;
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.card-head h2 {
  margin: 0;
  font-size: 15.5px;
}

.code-text {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  color: #3563e9;
  background: #f2f6ff;
  padding: 2px 7px;
  border-radius: 6px;
}

.scope-note {
  margin: 12px 0 0;
  font-size: 11.5px;
  color: #8a94a6;
}

.perm-list {
  display: flex;
  flex-wrap: wrap;
}

.total-text {
  font-size: 12px;
}

@media (max-width: 1080px) {
  .profile-grid {
    grid-template-columns: 1fr;
  }
}
</style>
