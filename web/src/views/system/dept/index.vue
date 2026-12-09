<template>
  <div class="page">
    <section class="page-card">
      <div class="page-header">
        <div>
          <h1 class="page-title">部门管理</h1>
          <p class="page-subtitle">维护组织架构，部门层级用于「本部门及下级」数据范围计算</p>
        </div>
        <div class="toolbar">
          <el-button :icon="Refresh" @click="loadTree">刷新</el-button>
          <el-button v-perm="'sys:dept:add'" type="primary" :icon="Plus" @click="openCreate(null)">
            新增部门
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
        <el-table-column prop="dept_name" label="部门名称" min-width="240" />
        <el-table-column prop="id" label="部门 ID" width="100" align="center" />
        <el-table-column prop="sort" label="排序" width="80" align="center" />
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 1 ? 'success' : 'info'" effect="light" size="small">
              {{ row.status === 1 ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="create_time" label="创建时间" min-width="170">
          <template #default="{ row }">{{ row.create_time || '—' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="210" fixed="right">
          <template #default="{ row }">
            <el-button
              v-perm="'sys:dept:add'"
              text
              type="primary"
              size="small"
              @click="openCreate(row)"
            >
              新增下级
            </el-button>
            <el-button v-perm="'sys:dept:edit'" text type="primary" size="small" @click="openEdit(row)">
              编辑
            </el-button>
            <el-button v-perm="'sys:dept:delete'" text type="danger" size="small" @click="handleDelete(row)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </section>

    <el-dialog
      v-model="dialog.visible"
      :title="dialog.isEdit ? '编辑部门' : '新增部门'"
      width="520px"
      destroy-on-close
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="上级部门">
          <el-tree-select
            v-model="form.parentId"
            :data="parentOptions"
            node-key="value"
            check-strictly
            default-expand-all
            style="width: 100%"
            placeholder="请选择上级部门"
          />
        </el-form-item>
        <el-form-item label="部门名称" prop="deptName">
          <el-input v-model="form.deptName" placeholder="如：装配车间" />
        </el-form-item>
        <div class="form-grid">
          <el-form-item label="排序">
            <el-input-number
              v-model="form.sort"
              :min="0"
              :max="999"
              controls-position="right"
              style="width: 100%"
            />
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
import { deptTree, getDept, createDept, updateDept, deleteDept } from '@/api/dept'

const loading = ref(false)
const submitting = ref(false)
const treeData = ref([])

const formRef = ref()
const dialog = reactive({ visible: false, isEdit: false })
const form = reactive({
  id: null,
  parentId: 0,
  deptName: '',
  sort: 0,
  status: 1,
})

const rules = {
  deptName: [{ required: true, message: '请输入部门名称', trigger: 'blur' }],
}

const parentOptions = computed(() => {
  const build = (nodes) =>
    nodes
      .filter((node) => node.id !== form.id)
      .map((node) => ({
        value: node.id,
        label: node.dept_name,
        children: node.children?.length ? build(node.children) : undefined,
      }))
  return [{ value: 0, label: '顶级部门', children: build(treeData.value) }]
})

async function loadTree() {
  loading.value = true
  try {
    treeData.value = (await deptTree()) || []
  } finally {
    loading.value = false
  }
}

function resetFormData() {
  Object.assign(form, {
    id: null,
    parentId: 0,
    deptName: '',
    sort: 0,
    status: 1,
  })
}

function openCreate(parent) {
  dialog.isEdit = false
  resetFormData()
  if (parent) form.parentId = parent.id
  dialog.visible = true
}

async function openEdit(row) {
  dialog.isEdit = true
  resetFormData()
  dialog.visible = true
  try {
    const detail = await getDept(row.id)
    Object.assign(form, {
      id: detail.id,
      parentId: detail.parent_id ?? 0,
      deptName: detail.dept_name,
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
    deptName: form.deptName.trim(),
    sort: form.sort,
    status: form.status,
  }

  submitting.value = true
  try {
    if (dialog.isEdit) {
      await updateDept(form.id, payload)
      ElMessage.success('更新成功')
    } else {
      await createDept(payload)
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
    await ElMessageBox.confirm(`确认删除部门「${row.dept_name}」？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch (e) {
    return
  }
  await deleteDept(row.id)
  ElMessage.success('删除成功')
  loadTree()
}

onMounted(loadTree)
</script>

<style scoped>
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 16px;
}
</style>
