<template>
  <div class="page">
    <section class="page-card">
      <div class="page-header">
        <div>
          <h1 class="page-title">物料管理</h1>
          <p class="page-subtitle">物料主数据：全局共享，重点在编码唯一、状态与库存预警</p>
        </div>
        <div class="toolbar">
          <el-input
            v-model="query.keyword"
            placeholder="搜索物料编码 / 名称"
            clearable
            style="width: 220px"
            :prefix-icon="Search"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          />
          <el-select v-model="query.category" placeholder="物料分类" clearable style="width: 130px" @change="handleSearch">
            <el-option v-for="c in CATEGORIES" :key="c" :label="c" :value="c" />
          </el-select>
          <el-select v-model="query.status" placeholder="状态" clearable style="width: 110px" @change="handleSearch">
            <el-option label="启用" :value="1" />
            <el-option label="停用" :value="0" />
          </el-select>
          <el-button type="primary" plain @click="handleSearch">查询</el-button>
          <el-button v-perm="'mes:material:add'" type="primary" :icon="Plus" @click="openCreate">
            新增物料
          </el-button>
        </div>
      </div>

      <el-alert type="info" :closable="false" show-icon class="tip-alert">
        <template #title>
          主数据不做数据权限过滤，与工单 / 报工这类「业务数据」是两种不同的建模方式；有库存的物料会被禁止删除（业务约束示例）。
        </template>
      </el-alert>
    </section>

    <section class="page-card">
      <el-table v-loading="loading" :data="list" row-key="id">
        <el-table-column label="物料编码" min-width="140">
          <template #default="{ row }">
            <code class="material-code">{{ row.material_code }}</code>
          </template>
        </el-table-column>
        <el-table-column prop="material_name" label="物料名称" min-width="170" show-overflow-tooltip />
        <el-table-column prop="spec" label="规格型号" min-width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ row.spec || '—' }}</template>
        </el-table-column>
        <el-table-column label="分类" min-width="100">
          <template #default="{ row }">
            <el-tag v-if="row.category" size="small" effect="plain">{{ row.category }}</el-tag>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column prop="unit" label="单位" width="80" align="center">
          <template #default="{ row }">{{ row.unit || '—' }}</template>
        </el-table-column>
        <el-table-column label="库存 / 安全库存" min-width="150">
          <template #default="{ row }">
            <span :class="{ 'stock-low': row.stock_qty < row.safety_stock }">{{ row.stock_qty }}</span>
            <span class="text-muted"> / {{ row.safety_stock }}</span>
            <el-tag v-if="row.stock_qty < row.safety_stock" type="danger" size="small" effect="light" class="low-tag">
              预警
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-switch
              v-if="store.hasPerm('mes:material:edit')"
              v-model="row.status"
              :active-value="1"
              :inactive-value="0"
              @change="(val) => handleStatusChange(row, val)"
            />
            <el-tag v-else :type="row.status === 1 ? 'success' : 'info'" size="small">
              {{ row.status === 1 ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="update_time" label="更新时间" min-width="170">
          <template #default="{ row }">{{ row.update_time || row.create_time || '—' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button v-perm="'mes:material:edit'" text type="primary" size="small" @click="openEdit(row)">
              编辑
            </el-button>
            <el-button v-perm="'mes:material:delete'" text type="danger" size="small" @click="handleDelete(row)">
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
      :title="dialog.isEdit ? '编辑物料' : '新增物料'"
      width="540px"
      destroy-on-close
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="96px">
        <el-form-item label="物料编码" prop="materialCode">
          <el-input v-model="form.materialCode" placeholder="如：M-1001，全局唯一" />
        </el-form-item>
        <el-form-item label="物料名称" prop="materialName">
          <el-input v-model="form.materialName" placeholder="请输入物料名称" />
        </el-form-item>
        <el-form-item label="规格型号">
          <el-input v-model="form.spec" placeholder="选填" />
        </el-form-item>
        <el-form-item label="分类">
          <el-select v-model="form.category" placeholder="请选择分类" clearable style="width: 100%">
            <el-option v-for="c in CATEGORIES" :key="c" :label="c" :value="c" />
          </el-select>
        </el-form-item>
        <el-form-item label="单位">
          <el-input v-model="form.unit" placeholder="件 / 个 / kg" />
        </el-form-item>
        <el-form-item label="当前库存">
          <el-input-number v-model="form.stockQty" :min="0" :precision="0" style="width: 100%" />
        </el-form-item>
        <el-form-item label="安全库存">
          <el-input-number v-model="form.safetyStock" :min="0" :precision="0" style="width: 100%" />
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
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search } from '@element-plus/icons-vue'
import {
  pageMaterials,
  createMaterial,
  updateMaterial,
  deleteMaterial,
} from '@/api/material'
import { useUserStore } from '@/stores/user'

const CATEGORIES = ['原材料', '标准件', '半成品', '成品', '辅料']

const store = useUserStore()
const loading = ref(false)
const submitting = ref(false)
const list = ref([])
const total = ref(0)

const query = reactive({ page: 1, pageSize: 10, keyword: '', category: '', status: '' })

const formRef = ref()
const dialog = reactive({ visible: false, isEdit: false })
const form = reactive({
  id: null,
  materialCode: '',
  materialName: '',
  spec: '',
  unit: '',
  category: '',
  stockQty: 0,
  safetyStock: 0,
  status: 1,
})

const rules = {
  materialCode: [{ required: true, message: '请输入物料编码', trigger: 'blur' }],
  materialName: [{ required: true, message: '请输入物料名称', trigger: 'blur' }],
}

async function loadList() {
  loading.value = true
  try {
    const data = await pageMaterials({
      page: query.page,
      pageSize: query.pageSize,
      keyword: query.keyword || undefined,
      category: query.category || undefined,
      status: query.status === '' ? undefined : query.status,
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
    materialCode: '',
    materialName: '',
    spec: '',
    unit: '',
    category: '',
    stockQty: 0,
    safetyStock: 0,
    status: 1,
  })
}

function openCreate() {
  dialog.isEdit = false
  resetFormData()
  dialog.visible = true
}

function openEdit(row) {
  dialog.isEdit = true
  Object.assign(form, {
    id: row.id,
    materialCode: row.material_code,
    materialName: row.material_name,
    spec: row.spec || '',
    unit: row.unit || '',
    category: row.category || '',
    stockQty: Number(row.stock_qty) || 0,
    safetyStock: Number(row.safety_stock) || 0,
    status: row.status,
  })
  dialog.visible = true
}

async function handleSubmit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  const payload = {
    materialCode: form.materialCode.trim(),
    materialName: form.materialName.trim(),
    spec: form.spec.trim() || null,
    unit: form.unit.trim() || null,
    category: form.category || null,
    stockQty: form.stockQty,
    safetyStock: form.safetyStock,
    status: form.status,
  }

  submitting.value = true
  try {
    if (dialog.isEdit) {
      await updateMaterial(form.id, payload)
      ElMessage.success('更新成功')
    } else {
      await createMaterial(payload)
      ElMessage.success('创建成功')
    }
    dialog.visible = false
    loadList()
  } finally {
    submitting.value = false
  }
}

async function handleStatusChange(row, val) {
  try {
    await updateMaterial(row.id, { status: val })
    ElMessage.success(val === 1 ? '已启用' : '已停用')
  } catch (e) {
    // 请求失败时回滚本地状态，避免界面与后端不一致
    row.status = val === 1 ? 0 : 1
  }
}

async function handleDelete(row) {
  try {
    await ElMessageBox.confirm(`确认删除物料「${row.material_name}」？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch (e) {
    return
  }
  await deleteMaterial(row.id)
  ElMessage.success('删除成功')
  if (list.value.length === 1 && query.page > 1) query.page -= 1
  loadList()
}

onMounted(loadList)
</script>

<style scoped>
.tip-alert {
  margin-top: 16px;
  border-radius: 9px;
}

.material-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  color: #2448b8;
  background: #eef3ff;
  padding: 3px 8px;
  border-radius: 6px;
  font-weight: 600;
}

.stock-low {
  color: #e5484d;
  font-weight: 600;
}

.low-tag {
  margin-left: 6px;
}
</style>
