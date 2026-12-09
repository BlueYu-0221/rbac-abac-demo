<template>
  <div class="page">
    <section class="page-card">
      <div class="page-header">
        <div>
          <h1 class="page-title">MES 工单</h1>
          <p class="page-subtitle">同一个接口，后端依据当前角色的 data_scope 自动过滤可见数据</p>
        </div>
        <div class="toolbar">
          <el-input
            v-model="query.keyword"
            placeholder="搜索工单号 / 产品名称"
            clearable
            style="width: 230px"
            :prefix-icon="Search"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          />
          <el-tree-select
            v-model="query.deptId"
            :data="deptOptions"
            placeholder="所属车间"
            clearable
            check-strictly
            style="width: 170px"
            @change="handleSearch"
          />
          <el-button type="primary" plain @click="handleSearch">查询</el-button>
          <el-button v-perm="'sys:workorder:add'" type="primary" :icon="Plus" @click="openCreate">
            新增工单
          </el-button>
        </div>
      </div>

      <el-alert type="info" :closable="false" show-icon class="scope-alert">
        <template #title>
          当前数据范围：<b>{{ currentScope.label }}</b>
          <span class="scope-sep">·</span>{{ currentScope.desc }}
        </template>
      </el-alert>
    </section>

    <section class="page-card">
      <el-table v-loading="loading" :data="list" row-key="id">
        <el-table-column label="工单号" min-width="160">
          <template #default="{ row }">
            <code class="order-no">{{ row.order_no }}</code>
          </template>
        </el-table-column>
        <el-table-column prop="product_name" label="产品名称" min-width="220" show-overflow-tooltip />
        <el-table-column label="所属车间" min-width="130">
          <template #default="{ row }">
            <el-tag v-if="row.dept_name" size="small" effect="plain">{{ row.dept_name }}</el-tag>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="创建人" min-width="120">
          <template #default="{ row }">{{ row.create_by_name || '—' }}</template>
        </el-table-column>
        <el-table-column prop="create_time" label="创建时间" min-width="170" />
        <el-table-column label="操作" width="170" fixed="right">
          <template #default="{ row }">
            <el-button v-perm="'sys:workorder:edit'" text type="primary" size="small" @click="openEdit(row)">
              编辑
            </el-button>
            <el-button v-perm="'sys:workorder:delete'" text type="danger" size="small" @click="handleDelete(row)">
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
      :title="dialog.isEdit ? '编辑工单' : '新增工单'"
      width="520px"
      destroy-on-close
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-form-item label="工单号" prop="orderNo">
          <el-input v-model="form.orderNo" placeholder="如：WO-2026-004" />
        </el-form-item>
        <el-form-item label="产品名称" prop="productName">
          <el-input v-model="form.productName" placeholder="请输入产品名称" />
        </el-form-item>
        <el-form-item label="所属车间" prop="deptId">
          <el-tree-select
            v-model="form.deptId"
            :data="deptOptions"
            check-strictly
            default-expand-all
            placeholder="请选择车间 / 部门"
            style="width: 100%"
          />
        </el-form-item>
        <el-alert
          type="warning"
          :closable="false"
          show-icon
          title="新增工单将记录当前登录人为创建人，受「仅本人数据」范围约束的账号只能看到自己创建的工单。"
        />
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
import { Plus, Search } from '@element-plus/icons-vue'
import {
  pageWorkOrders,
  createWorkOrder,
  updateWorkOrder,
  deleteWorkOrder,
} from '@/api/workorder'
import { scopedDeptTree } from '@/api/dept'
import { useUserStore } from '@/stores/user'
import { DATA_SCOPES, toTreeOptions } from '@/utils/tree'

const store = useUserStore()
const loading = ref(false)
const submitting = ref(false)
const list = ref([])
const total = ref(0)
const deptOptions = ref([])

const query = reactive({ page: 1, pageSize: 10, keyword: '', deptId: null })

const formRef = ref()
const dialog = reactive({ visible: false, isEdit: false })
const form = reactive({ id: null, orderNo: '', productName: '', deptId: null })

const rules = {
  orderNo: [{ required: true, message: '请输入工单号', trigger: 'blur' }],
  productName: [{ required: true, message: '请输入产品名称', trigger: 'blur' }],
  deptId: [{ required: true, message: '请选择所属车间', trigger: 'change' }],
}

const currentScope = computed(() => {
  const scope = store.roles.length
    ? Math.min(...store.roles.map((r) => Number(r.dataScope) || 4))
    : 4
  return DATA_SCOPES.find((item) => item.value === scope) || DATA_SCOPES[3]
})

async function loadList() {
  loading.value = true
  try {
    const data = await pageWorkOrders({
      page: query.page,
      pageSize: query.pageSize,
      keyword: query.keyword || undefined,
      deptId: query.deptId || undefined,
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

async function loadDepts() {
  try {
    const tree = await scopedDeptTree()
    deptOptions.value = toTreeOptions(tree || [], 'dept_name')
  } catch (e) {
    // 忽略
  }
}

function resetFormData() {
  Object.assign(form, { id: null, orderNo: '', productName: '', deptId: null })
}

function openCreate() {
  dialog.isEdit = false
  resetFormData()
  dialog.visible = true
}

function hasDeptOption(id) {
  const walk = (nodes = []) => nodes.some((n) => n.value === id || walk(n.children))
  return walk(deptOptions.value)
}

function openEdit(row) {
  dialog.isEdit = true
  // 历史数据可能落在当前数据范围外，补一个只读节点，避免下拉显示成裸 id
  if (row.dept_id && !hasDeptOption(row.dept_id)) {
    deptOptions.value = [
      ...deptOptions.value,
      { value: row.dept_id, label: row.dept_name || String(row.dept_id), disabled: true },
    ]
  }
  Object.assign(form, {
    id: row.id,
    orderNo: row.order_no,
    productName: row.product_name,
    deptId: row.dept_id,
  })
  dialog.visible = true
}

async function handleSubmit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  const payload = {
    orderNo: form.orderNo.trim(),
    productName: form.productName.trim(),
    deptId: form.deptId,
  }

  submitting.value = true
  try {
    if (dialog.isEdit) {
      await updateWorkOrder(form.id, payload)
      ElMessage.success('更新成功')
    } else {
      await createWorkOrder(payload)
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
    await ElMessageBox.confirm(`确认删除工单「${row.order_no}」？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch (e) {
    return
  }
  await deleteWorkOrder(row.id)
  ElMessage.success('删除成功')
  if (list.value.length === 1 && query.page > 1) query.page -= 1
  loadList()
}

onMounted(() => {
  loadList()
  loadDepts()
})
</script>

<style scoped>
.scope-alert {
  margin-top: 16px;
  border-radius: 9px;
}

.scope-sep {
  margin: 0 6px;
  color: #b6c0d1;
}

.order-no {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  color: #2448b8;
  background: #eef3ff;
  padding: 3px 8px;
  border-radius: 6px;
  font-weight: 600;
}
</style>
