<template>
  <div class="page">
    <section class="page-card">
      <div class="page-header">
        <div>
          <h1 class="page-title">菜单管理</h1>
          <p class="page-subtitle">维护目录、菜单与按钮权限标识，角色通过勾选菜单获取权限</p>
        </div>
        <div class="toolbar">
          <el-button :icon="Refresh" @click="loadTree">刷新</el-button>
          <el-button v-perm="'sys:menu:add'" type="primary" :icon="Plus" @click="openCreate(null)">
            新增菜单
          </el-button>
        </div>
      </div>
    </section>

    <section class="page-card">
      <el-table
        v-loading="loading"
        :data="treeData"
        row-key="id"
        default-expand-all
        :tree-props="{ children: 'children' }"
      >
        <el-table-column prop="menu_name" label="菜单名称" min-width="220" />
        <el-table-column label="类型" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="menuTypeTag(row.menu_type)" effect="light" size="small">
              {{ menuTypeText(row.menu_type) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="perms" label="权限标识" min-width="190">
          <template #default="{ row }">
            <code v-if="row.perms" class="code-text">{{ row.perms }}</code>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column prop="path" label="路由地址" min-width="150">
          <template #default="{ row }">{{ row.path || '—' }}</template>
        </el-table-column>
        <el-table-column prop="component" label="组件路径" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">{{ row.component || '—' }}</template>
        </el-table-column>
        <el-table-column prop="sort" label="排序" width="70" align="center" />
        <el-table-column label="状态" width="88" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'" effect="light" size="small">
              {{ row.status === 1 ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button
              v-perm="'sys:menu:add'"
              text
              type="primary"
              size="small"
              @click="openCreate(row)"
            >
              新增下级
            </el-button>
            <el-button v-perm="'sys:menu:edit'" text type="primary" size="small" @click="openEdit(row)">
              编辑
            </el-button>
            <el-button v-perm="'sys:menu:delete'" text type="danger" size="small" @click="handleDelete(row)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </section>

    <el-dialog
      v-model="dialog.visible"
      :title="dialog.isEdit ? '编辑菜单' : '新增菜单'"
      width="620px"
      top="7vh"
      destroy-on-close
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="92px">
        <el-form-item label="上级菜单">
          <el-tree-select
            v-model="form.parentId"
            :data="parentOptions"
            node-key="value"
            check-strictly
            default-expand-all
            style="width: 100%"
            placeholder="请选择上级菜单"
          />
        </el-form-item>
        <el-form-item label="菜单类型" prop="menuType">
          <el-radio-group v-model="form.menuType">
            <el-radio :value="1">菜单</el-radio>
            <el-radio :value="2">按钮</el-radio>
            <el-radio :value="3">权限</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="菜单名称" prop="menuName">
          <el-input v-model="form.menuName" placeholder="如：用户管理" />
        </el-form-item>
        <el-form-item label="权限标识" prop="perms">
          <el-input v-model="form.perms" placeholder="如：sys:user:list" />
        </el-form-item>
        <template v-if="form.menuType === 1">
          <el-form-item label="路由地址" prop="path">
            <el-input v-model="form.path" placeholder="如：/system/user" />
          </el-form-item>
          <el-form-item label="组件路径" prop="component">
            <el-input v-model="form.component" placeholder="如：@/views/system/user/index" />
          </el-form-item>
          <el-form-item label="图标">
            <el-input v-model="form.icon" placeholder="如：setting / user / tool" />
          </el-form-item>
        </template>
        <div class="form-grid">
          <el-form-item label="排序">
            <el-input-number v-model="form.sort" :min="0" :max="999" controls-position="right" style="width: 100%" />
          </el-form-item>
          <el-form-item label="状态">
            <el-radio-group v-model="form.status">
              <el-radio :value="1">启用</el-radio>
              <el-radio :value="0">停用</el-radio>
            </el-radio-group>
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="dialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh } from '@element-plus/icons-vue'
import { menuTree, getMenu, createMenu, updateMenu, deleteMenu } from '@/api/menu'

const loading = ref(false)
const submitting = ref(false)
const treeData = ref([])

const formRef = ref()
const dialog = reactive({ visible: false, isEdit: false })
const form = reactive({
  id: null,
  parentId: 0,
  menuName: '',
  menuType: 1,
  perms: '',
  path: '',
  component: '',
  icon: '',
  sort: 0,
  status: 1,
})

const rules = {
  menuName: [{ required: true, message: '请输入菜单名称', trigger: 'blur' }],
  menuType: [{ required: true, message: '请选择菜单类型', trigger: 'change' }],
}

const menuTypeText = (type) => ({ 1: '菜单', 2: '按钮', 3: '权限' })[Number(type)] || '未知'
const menuTypeTag = (type) => ({ 1: 'primary', 2: 'warning', 3: 'info' })[Number(type)] || 'info'

const parentOptions = computed(() => {
  const build = (nodes) =>
    nodes
      .filter((node) => node.id !== form.id)
      .map((node) => ({
        value: node.id,
        label: node.menu_name,
        children: node.children?.length ? build(node.children) : undefined,
      }))
  return [{ value: 0, label: '顶级菜单', children: build(treeData.value) }]
})

async function loadTree() {
  loading.value = true
  try {
    treeData.value = (await menuTree()) || []
  } finally {
    loading.value = false
  }
}

function resetFormData() {
  Object.assign(form, {
    id: null,
    parentId: 0,
    menuName: '',
    menuType: 1,
    perms: '',
    path: '',
    component: '',
    icon: '',
    sort: 0,
    status: 1,
  })
}

function openCreate(parent) {
  dialog.isEdit = false
  resetFormData()
  if (parent) {
    form.parentId = parent.id
    form.menuType = parent.menu_type === 1 ? 1 : 2
  }
  dialog.visible = true
}

async function openEdit(row) {
  dialog.isEdit = true
  resetFormData()
  dialog.visible = true
  try {
    const detail = await getMenu(row.id)
    Object.assign(form, {
      id: detail.id,
      parentId: detail.parent_id ?? 0,
      menuName: detail.menu_name,
      menuType: detail.menu_type,
      perms: detail.perms || '',
      path: detail.path || '',
      component: detail.component || '',
      icon: detail.icon || '',
      sort: detail.sort ?? 0,
      status: detail.status,
    })
  } catch (e) {
    dialog.visible = false
  }
}

async function handleSubmit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  const payload = {
    parentId: form.parentId || 0,
    menuName: form.menuName.trim(),
    menuType: form.menuType,
    perms: form.perms.trim() || null,
    path: form.menuType === 1 ? form.path.trim() || null : null,
    component: form.menuType === 1 ? form.component.trim() || null : null,
    icon: form.menuType === 1 ? form.icon.trim() || null : null,
    sort: form.sort,
    status: form.status,
  }

  submitting.value = true
  try {
    if (dialog.isEdit) {
      await updateMenu(form.id, payload)
      ElMessage.success('更新成功')
    } else {
      await createMenu(payload)
      ElMessage.success('创建成功')
    }
    dialog.visible = false
    loadTree()
  } finally {
    submitting.value = false
  }
}

async function handleDelete(row) {
  try {
    await ElMessageBox.confirm(`确认删除菜单「${row.menu_name}」？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch (e) {
    return
  }
  await deleteMenu(row.id)
  ElMessage.success('删除成功')
  loadTree()
}

onMounted(loadTree)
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

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 16px;
}
</style>
