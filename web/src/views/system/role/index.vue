<template>
  <div class="page">
    <section class="page-card">
      <div class="page-header">
        <div>
          <h1 class="page-title">角色管理</h1>
          <p class="page-subtitle">配置角色菜单权限与数据范围（data_scope）</p>
        </div>
        <div class="toolbar">
          <el-input
            v-model="query.keyword"
            placeholder="搜索角色名称 / 标识"
            clearable
            style="width: 220px"
            :prefix-icon="Search"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          />
          <el-button type="primary" plain @click="handleSearch">查询</el-button>
          <el-button v-perm="'sys:role:add'" type="primary" :icon="Plus" @click="openCreate">
            新增角色
          </el-button>
        </div>
      </div>
    </section>

    <section class="page-card">
      <el-table v-loading="loading" :data="list" row-key="id">
        <el-table-column prop="role_name" label="角色名称" min-width="150" />
        <el-table-column prop="role_code" label="角色标识" min-width="160">
          <template #default="{ row }">
            <code class="code-text">{{ row.role_code }}</code>
          </template>
        </el-table-column>
        <el-table-column label="数据范围" min-width="220">
          <template #default="{ row }">
            <el-tag :type="dataScopeColor(row.data_scope)" effect="light" size="small">
              {{ dataScopeLabel(row.data_scope) }}
            </el-tag>
            <p class="scope-desc">{{ scopeDesc(row.data_scope) }}</p>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'" effect="light" size="small">
              {{ row.status === 1 ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="create_time" label="创建时间" min-width="170" />
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <el-button v-perm="'sys:role:edit'" text type="primary" size="small" @click="openEdit(row)">
              编辑
            </el-button>
            <el-button
              v-perm="'sys:role:delete'"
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
      :title="dialog.isEdit ? '编辑角色' : '新增角色'"
      width="720px"
      top="6vh"
      destroy-on-close
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="96px">
        <div class="form-grid">
          <el-form-item label="角色名称" prop="roleName">
            <el-input v-model="form.roleName" placeholder="如：车间主管" />
          </el-form-item>
          <el-form-item label="角色标识" prop="roleCode">
            <el-input v-model="form.roleCode" placeholder="如：workshop_admin" />
          </el-form-item>
          <el-form-item label="数据范围" prop="dataScope">
            <el-select v-model="form.dataScope" style="width: 100%">
              <el-option
                v-for="scope in DATA_SCOPES"
                :key="scope.value"
                :label="`${scope.value} · ${scope.label}`"
                :value="scope.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="状态">
            <el-radio-group v-model="form.status">
              <el-radio :value="1">启用</el-radio>
              <el-radio :value="0">停用</el-radio>
            </el-radio-group>
          </el-form-item>
        </div>

        <el-alert
          :title="scopeDesc(form.dataScope)"
          type="info"
          :closable="false"
          show-icon
          class="scope-alert"
        />

        <el-form-item label="菜单权限">
          <div class="tree-box">
            <el-tree
              ref="menuTreeRef"
              :data="menuTreeData"
              :props="{ label: 'menu_name', children: 'children' }"
              node-key="id"
              show-checkbox
              default-expand-all
            >
              <template #default="{ data }">
                <span class="tree-node">
                  <span>{{ data.menu_name }}</span>
                  <el-tag size="small" :type="menuTypeTag(data.menu_type)" effect="plain">
                    {{ menuTypeText(data.menu_type) }}
                  </el-tag>
                  <code v-if="data.perms" class="tree-perm">{{ data.perms }}</code>
                </span>
              </template>
            </el-tree>
          </div>
        </el-form-item>

        <el-form-item v-if="Number(form.dataScope) === 5" label="自定义部门">
          <div class="tree-box">
            <el-tree
              ref="deptTreeRef"
              :data="deptTreeData"
              :props="{ label: 'dept_name', children: 'children' }"
              node-key="id"
              show-checkbox
              check-strictly
              default-expand-all
            />
          </div>
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="dialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { nextTick, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search } from '@element-plus/icons-vue'
import { pageRoles, getRole, createRole, updateRole, deleteRole } from '@/api/role'
import { menuTree } from '@/api/menu'
import { deptTree } from '@/api/dept'
import { DATA_SCOPES, dataScopeLabel, dataScopeColor } from '@/utils/tree'

const loading = ref(false)
const submitting = ref(false)
const list = ref([])
const total = ref(0)
const menuTreeData = ref([])
const deptTreeData = ref([])

const query = reactive({ page: 1, pageSize: 10, keyword: '' })

const formRef = ref()
const menuTreeRef = ref()
const deptTreeRef = ref()
const dialog = reactive({ visible: false, isEdit: false })
const form = reactive({
  id: null,
  roleName: '',
  roleCode: '',
  dataScope: 4,
  status: 1,
})

const rules = {
  roleName: [{ required: true, message: '请输入角色名称', trigger: 'blur' }],
  roleCode: [{ required: true, message: '请输入角色标识', trigger: 'blur' }],
  dataScope: [{ required: true, message: '请选择数据范围', trigger: 'change' }],
}

const scopeDesc = (value) =>
  DATA_SCOPES.find((item) => item.value === Number(value))?.desc || ''

const menuTypeText = (type) => ({ 1: '菜单', 2: '按钮', 3: '权限' })[Number(type)] || '节点'
const menuTypeTag = (type) => ({ 1: 'primary', 2: 'warning', 3: 'info' })[Number(type)] || 'info'

function collectLeafIds(nodes, set = new Set()) {
  nodes.forEach((node) => {
    if (node.children?.length) collectLeafIds(node.children, set)
    else set.add(node.id)
  })
  return set
}

async function loadResources() {
  try {
    const [menus, depts] = await Promise.all([menuTree(), deptTree()])
    menuTreeData.value = menus || []
    deptTreeData.value = depts || []
  } catch (e) {
    // 忽略资源加载异常
  }
}

async function loadList() {
  loading.value = true
  try {
    const data = await pageRoles({
      page: query.page,
      pageSize: query.pageSize,
      keyword: query.keyword || undefined,
    })
    list.value = data.list || []
    total.value = data.total || 0
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  query.page = 1
  loadList()
}

function resetFormData() {
  Object.assign(form, {
    id: null,
    roleName: '',
    roleCode: '',
    dataScope: 4,
    status: 1,
  })
}

async function ensureResources() {
  if (!menuTreeData.value.length) await loadResources()
}

async function openCreate() {
  await ensureResources()
  dialog.isEdit = false
  resetFormData()
  dialog.visible = true
  await nextTick()
  menuTreeRef.value?.setCheckedKeys([])
  deptTreeRef.value?.setCheckedKeys([])
}

async function openEdit(row) {
  await ensureResources()
  dialog.isEdit = true
  resetFormData()
  dialog.visible = true
  try {
    const detail = await getRole(row.id)
    Object.assign(form, {
      id: detail.id,
      roleName: detail.role_name,
      roleCode: detail.role_code,
      dataScope: detail.data_scope,
      status: detail.status,
    })
    await nextTick()
    const leafIds = collectLeafIds(menuTreeData.value)
    const checkedMenus = (detail.menuIds || []).filter((id) => leafIds.has(id))
    menuTreeRef.value?.setCheckedKeys(checkedMenus)

    const deptLeafIds = collectLeafIds(deptTreeData.value)
    const checkedDepts = (detail.deptIds || []).filter((id) => deptLeafIds.has(id))
    deptTreeRef.value?.setCheckedKeys(checkedDepts)
  } catch (e) {
    dialog.visible = false
  }
}

async function handleSubmit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  const checked = menuTreeRef.value?.getCheckedKeys() || []
  const halfChecked = menuTreeRef.value?.getHalfCheckedKeys() || []
  const menuIds = Array.from(new Set([...checked, ...halfChecked]))
  const deptIds =
    Number(form.dataScope) === 5 ? deptTreeRef.value?.getCheckedKeys() || [] : []

  const payload = {
    roleName: form.roleName.trim(),
    roleCode: form.roleCode.trim(),
    dataScope: Number(form.dataScope),
    status: form.status,
    menuIds,
    deptIds,
  }

  submitting.value = true
  try {
    if (dialog.isEdit) {
      await updateRole(form.id, payload)
      ElMessage.success('更新成功')
    } else {
      await createRole(payload)
      ElMessage.success('创建成功')
    }
    dialog.visible = false
    loadList()
  } finally {
    submitting.value = false
  }
}

async function handleDelete(row) {
  try {
    await ElMessageBox.confirm(`确认删除角色「${row.role_name}」？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch (e) {
    return
  }
  await deleteRole(row.id)
  ElMessage.success('删除成功')
  if (list.value.length === 1 && query.page > 1) query.page -= 1
  loadList()
}

onMounted(() => {
  loadList()
  loadResources()
})
</script>

<style scoped>
.code-text {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  color: #3563e9;
  background: #f2f6ff;
  padding: 2px 7px;
  border-radius: 6px;
}

.scope-desc {
  margin: 4px 0 0;
  font-size: 11.5px;
  color: #8a94a6;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 16px;
}

.scope-alert {
  margin: 0 0 16px;
}

.tree-box {
  width: 100%;
  max-height: 250px;
  overflow: auto;
  border: 1px solid #e6ebf3;
  border-radius: 9px;
  padding: 8px 10px;
  background: #fbfcfe;
}

.tree-node {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.tree-perm {
  font-size: 11px;
  color: #8a94a6;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

@media (max-width: 760px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
