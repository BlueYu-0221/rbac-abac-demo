<template>
  <div class="page">
    <section class="page-card">
      <div class="page-header">
        <div>
          <h1 class="page-title">用户管理</h1>
          <p class="page-subtitle">维护系统账号、所属部门与角色授权</p>
        </div>
        <div class="toolbar">
          <el-input
            v-model="query.keyword"
            placeholder="搜索账号 / 昵称"
            clearable
            style="width: 220px"
            :prefix-icon="Search"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          />
          <el-select v-model="query.status" placeholder="账号状态" clearable style="width: 130px" @change="handleSearch">
            <el-option label="启用" :value="1" />
            <el-option label="停用" :value="0" />
          </el-select>
          <el-button type="primary" plain @click="handleSearch">查询</el-button>
          <el-button v-perm="'sys:user:add'" type="primary" :icon="Plus" @click="openCreate">
            新增用户
          </el-button>
        </div>
      </div>
    </section>

    <section class="page-card">
      <el-table v-loading="loading" :data="list" row-key="id">
        <el-table-column label="用户" min-width="190">
          <template #default="{ row }">
            <div class="user-cell">
              <el-avatar :size="32" class="table-avatar">{{ (row.nickname || row.username).slice(0, 1) }}</el-avatar>
              <div>
                <strong>{{ row.nickname || '—' }}</strong>
                <span>{{ row.username }}</span>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="所属部门" min-width="130">
          <template #default="{ row }">{{ deptMap.get(row.dept_id) || '—' }}</template>
        </el-table-column>
        <el-table-column label="角色" min-width="180">
          <template #default="{ row }">
            <el-tag
              v-for="role in row.roles"
              :key="role.id"
              size="small"
              effect="plain"
              class="role-tag"
            >
              {{ role.roleName }}
            </el-tag>
            <span v-if="!row.roles?.length" class="text-muted">未分配</span>
          </template>
        </el-table-column>
        <el-table-column prop="email" label="邮箱" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">{{ row.email || '—' }}</template>
        </el-table-column>
        <el-table-column prop="phone" label="手机号" min-width="130">
          <template #default="{ row }">{{ row.phone || '—' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'" effect="light" size="small">
              {{ row.status === 1 ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="create_time" label="创建时间" min-width="170" />
        <el-table-column label="操作" width="210" fixed="right">
          <template #default="{ row }">
            <el-button v-perm="'sys:user:edit'" text type="primary" size="small" @click="openEdit(row)">
              编辑
            </el-button>
            <el-button v-perm="'sys:user:edit'" text type="warning" size="small" @click="openReset(row)">
              重置密码
            </el-button>
            <el-button
              v-perm="'sys:user:delete'"
              text
              type="danger"
              size="small"
              :disabled="row.id === 1"
              @click="handleDelete(row)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="table-footer">
        <el-pagination
          v-model:current-page="query.page"
          v-model:page-size="query.pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          background
          @current-change="loadList"
          @size-change="handleSearch"
        />
      </div>
    </section>

    <el-dialog
      v-model="dialog.visible"
      :title="dialog.isEdit ? '编辑用户' : '新增用户'"
      width="560px"
      destroy-on-close
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="88px">
        <el-form-item label="账号" prop="username">
          <el-input v-model="form.username" placeholder="登录账号" :disabled="dialog.isEdit" />
        </el-form-item>
        <el-form-item v-if="!dialog.isEdit" label="密码" prop="password">
          <el-input v-model="form.password" type="password" placeholder="至少 6 位" show-password />
        </el-form-item>
        <el-form-item label="昵称" prop="nickname">
          <el-input v-model="form.nickname" placeholder="显示名称" />
        </el-form-item>
        <el-form-item label="所属部门" prop="deptId">
          <el-tree-select
            v-model="form.deptId"
            :data="deptOptions"
            :props="{ label: 'label' }"
            check-strictly
            clearable
            placeholder="请选择部门"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="角色" prop="roleIds">
          <el-select v-model="form.roleIds" multiple placeholder="请选择角色" style="width: 100%">
            <el-option
              v-for="role in roleOptions"
              :key="role.id"
              :label="role.role_name"
              :value="role.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="邮箱" prop="email">
          <el-input v-model="form.email" placeholder="name@example.com" />
        </el-form-item>
        <el-form-item label="手机号" prop="phone">
          <el-input v-model="form.phone" placeholder="选填" />
        </el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="form.status">
            <el-radio :value="1">启用</el-radio>
            <el-radio :value="0">停用</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="resetDialog.visible" title="重置密码" width="420px" destroy-on-close>
      <el-form ref="resetFormRef" :model="resetForm" :rules="resetRules" label-width="90px">
        <el-form-item label="账号">
          <el-input :model-value="resetDialog.username" disabled />
        </el-form-item>
        <el-form-item label="新密码" prop="newPassword">
          <el-input v-model="resetForm.newPassword" type="password" placeholder="至少 6 位" show-password />
        </el-form-item>
        <el-form-item label="确认密码" prop="confirmPassword">
          <el-input v-model="resetForm.confirmPassword" type="password" placeholder="再次输入" show-password />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="resetDialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleResetSubmit">确认重置</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search } from '@element-plus/icons-vue'
import {
  pageUsers,
  getUser,
  createUser,
  updateUser,
  deleteUser,
  resetUserPassword,
} from '@/api/user'
import { listRoles } from '@/api/role'
import { deptTree } from '@/api/dept'
import { toTreeOptions, buildIdNameMap } from '@/utils/tree'

const loading = ref(false)
const submitting = ref(false)
const list = ref([])
const total = ref(0)
const roleOptions = ref([])
const deptOptions = ref([])
const deptMap = ref(new Map())

const query = reactive({ page: 1, pageSize: 10, keyword: '', status: '' })

const formRef = ref()
const dialog = reactive({ visible: false, isEdit: false })
const form = reactive({
  id: null,
  username: '',
  password: '',
  nickname: '',
  deptId: null,
  roleIds: [],
  email: '',
  phone: '',
  status: 1,
})

const rules = {
  username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [{ required: true, min: 6, message: '密码至少 6 位', trigger: 'blur' }],
  email: [{ type: 'email', message: '邮箱格式不正确', trigger: 'blur' }],
}

const resetFormRef = ref()
const resetDialog = reactive({ visible: false, username: '', userId: null })
const resetForm = reactive({ newPassword: '', confirmPassword: '' })
const resetRules = {
  newPassword: [{ required: true, min: 6, message: '密码至少 6 位', trigger: 'blur' }],
  confirmPassword: [
    { required: true, message: '请再次输入密码', trigger: 'blur' },
    {
      validator: (rule, value, callback) => {
        if (value !== resetForm.newPassword) callback(new Error('两次输入的密码不一致'))
        else callback()
      },
      trigger: 'blur',
    },
  ],
}

function resetQuery() {
  query.page = 1
}

async function loadList() {
  loading.value = true
  try {
    const params = {
      page: query.page,
      pageSize: query.pageSize,
      keyword: query.keyword || undefined,
      status: query.status === '' ? undefined : query.status,
    }
    const data = await pageUsers(params)
    list.value = data.list || []
    total.value = data.total || 0
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  resetQuery()
  loadList()
}

async function loadOptions() {
  try {
    const [roles, tree] = await Promise.all([listRoles(), deptTree()])
    roleOptions.value = roles || []
    deptOptions.value = toTreeOptions(tree || [], 'dept_name')
    deptMap.value = buildIdNameMap(tree || [], 'id', 'dept_name')
  } catch (e) {
    // 无角色查看权限时忽略，仅影响下拉选项
  }
}

function resetFormData() {
  Object.assign(form, {
    id: null,
    username: '',
    password: '',
    nickname: '',
    deptId: null,
    roleIds: [],
    email: '',
    phone: '',
    status: 1,
  })
}

function openCreate() {
  dialog.isEdit = false
  resetFormData()
  dialog.visible = true
}

async function openEdit(row) {
  dialog.isEdit = true
  resetFormData()
  dialog.visible = true
  try {
    const detail = await getUser(row.id)
    Object.assign(form, {
      id: detail.id,
      username: detail.username,
      nickname: detail.nickname || '',
      deptId: detail.dept_id ?? null,
      roleIds: (detail.roles || []).map((r) => r.id),
      email: detail.email || '',
      phone: detail.phone || '',
      status: detail.status,
    })
  } catch (e) {
    dialog.visible = false
  }
}

async function handleSubmit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    const payload = {
      username: form.username.trim(),
      nickname: form.nickname.trim() || null,
      deptId: form.deptId || null,
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      status: form.status,
      roleIds: form.roleIds,
    }
    if (dialog.isEdit) {
      await updateUser(form.id, payload)
      ElMessage.success('更新成功')
    } else {
      await createUser({ ...payload, password: form.password })
      ElMessage.success('创建成功')
    }
    dialog.visible = false
    loadList()
  } finally {
    submitting.value = false
  }
}

function openReset(row) {
  resetDialog.visible = true
  resetDialog.username = row.username
  resetDialog.userId = row.id
  resetForm.newPassword = ''
  resetForm.confirmPassword = ''
}

async function handleResetSubmit() {
  const valid = await resetFormRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    await resetUserPassword(resetDialog.userId, resetForm.newPassword)
    ElMessage.success('密码已重置')
    resetDialog.visible = false
  } finally {
    submitting.value = false
  }
}

async function handleDelete(row) {
  try {
    await ElMessageBox.confirm(`确认删除用户「${row.nickname || row.username}」？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch (e) {
    return
  }
  await deleteUser(row.id)
  ElMessage.success('删除成功')
  if (list.value.length === 1 && query.page > 1) query.page -= 1
  loadList()
}

onMounted(() => {
  loadList()
  loadOptions()
})
</script>

<style scoped>
.user-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.user-cell div {
  display: flex;
  flex-direction: column;
  line-height: 1.35;
}

.user-cell strong {
  font-size: 13px;
  font-weight: 600;
}

.user-cell span {
  font-size: 11.5px;
  color: #8a94a6;
}

.table-avatar {
  background: linear-gradient(135deg, #eaf0ff, #dbe6ff);
  color: #3563e9;
  font-weight: 600;
}

.role-tag {
  margin-right: 6px;
}
</style>
