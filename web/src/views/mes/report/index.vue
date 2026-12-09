<template>
  <div class="page">
    <section class="page-card">
      <div class="page-header">
        <div>
          <h1 class="page-title">生产报工</h1>
          <p class="page-subtitle">关联工单、记录合格与不良数量，审核通过后进入看板统计</p>
        </div>
        <div class="toolbar">
          <el-input
            v-model="query.keyword"
            placeholder="搜索报工单号 / 工单 / 产品"
            clearable
            style="width: 240px"
            :prefix-icon="Search"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          />
          <el-select v-model="query.status" placeholder="审核状态" clearable style="width: 130px" @change="handleSearch">
            <el-option v-for="(item, key) in STATUS_MAP" :key="key" :label="item.label" :value="Number(key)" />
          </el-select>
          <el-tree-select
            v-model="query.deptId"
            :data="deptOptions"
            placeholder="所属车间"
            clearable
            check-strictly
            style="width: 160px"
            @change="handleSearch"
          />
          <el-button type="primary" plain @click="handleSearch">查询</el-button>
          <el-button v-perm="'mes:report:add'" type="primary" :icon="Plus" @click="openCreate">
            新增报工
          </el-button>
        </div>
      </div>
    </section>

    <section class="page-card">
      <el-table v-loading="loading" :data="list" row-key="id">
        <el-table-column label="报工单号" min-width="170">
          <template #default="{ row }">
            <code class="report-no">{{ row.report_no }}</code>
          </template>
        </el-table-column>
        <el-table-column label="关联工单" min-width="200">
          <template #default="{ row }">
            <div class="two-line">
              <strong>{{ row.order_no || '—' }}</strong>
              <span>{{ row.product_name || '' }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="车间" min-width="110">
          <template #default="{ row }">
            <el-tag v-if="row.dept_name" size="small" effect="plain">{{ row.dept_name }}</el-tag>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column prop="report_qty" label="报工数" width="90" align="center" />
        <el-table-column label="合格" width="80" align="center">
          <template #default="{ row }"><span class="ok-text">{{ row.qualified_qty }}</span></template>
        </el-table-column>
        <el-table-column label="不良" width="80" align="center">
          <template #default="{ row }">
            <span :class="{ 'bad-text': row.defect_qty > 0 }">{{ row.defect_qty }}</span>
          </template>
        </el-table-column>
        <el-table-column label="良品率" width="100" align="center">
          <template #default="{ row }">
            <span :class="{ 'rate-low': qualifiedRate(row) < 95 }">{{ qualifiedRate(row) }}%</span>
          </template>
        </el-table-column>
        <el-table-column prop="report_date" label="报工日期" min-width="120" />
        <el-table-column label="审核状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="STATUS_MAP[row.status].type" size="small" effect="light">
              {{ STATUS_MAP[row.status].label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="创建 / 审核" min-width="150">
          <template #default="{ row }">
            <div class="two-line">
              <strong>{{ row.create_by_name || '—' }}</strong>
              <span v-if="row.audit_by_name">{{ row.audit_by_name }} · {{ row.audit_time }}</span>
              <span v-else>未审核</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.status === 0"
              v-perm="'mes:report:audit'"
              text
              type="success"
              size="small"
              @click="openAudit(row)"
            >
              审核
            </el-button>
            <el-button
              v-if="row.status === 0"
              v-perm="'mes:report:delete'"
              text
              type="danger"
              size="small"
              @click="handleDelete(row)"
            >
              删除
            </el-button>
            <span v-if="row.status !== 0" class="text-muted">—</span>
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

    <el-dialog v-model="dialog.visible" title="新增报工" width="560px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="96px">
        <el-form-item label="关联工单" prop="workOrderId">
          <el-select
            v-model="form.workOrderId"
            filterable
            placeholder="请选择工单"
            style="width: 100%"
            :loading="orderLoading"
          >
            <el-option
              v-for="wo in workOrders"
              :key="wo.id"
              :label="`${wo.order_no} · ${wo.product_name}`"
              :value="wo.id"
            />
          </el-select>
          <p v-if="!orderLoading && !workOrders.length" class="form-tip">
            当前数据范围内暂无可报工的工单
          </p>
        </el-form-item>
        <el-form-item label="报工数量" prop="reportQty">
          <el-input-number
            v-model="form.reportQty"
            :min="1"
            :precision="0"
            style="width: 100%"
            @change="syncDefect"
          />
        </el-form-item>
        <el-form-item label="合格数量" prop="qualifiedQty">
          <el-input-number
            v-model="form.qualifiedQty"
            :min="0"
            :precision="0"
            style="width: 100%"
            @change="syncDefect"
          />
        </el-form-item>
        <el-form-item label="不良数量" prop="defectQty">
          <el-input-number
            v-model="form.defectQty"
            :min="0"
            :precision="0"
            style="width: 100%"
            @change="syncQualified"
          />
        </el-form-item>
        <el-form-item label="报工日期" prop="reportDate">
          <el-date-picker
            v-model="form.reportDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="选择日期"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="选填" />
        </el-form-item>
        <el-alert
          type="info"
          :closable="false"
          show-icon
          title="合格数量 + 不良数量必须等于报工数量；提交后状态为「待审核」，审核通过才会计入生产看板。"
        />
      </el-form>
      <template #footer>
        <el-button @click="dialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">提交报工</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="auditDialog.visible" title="审核报工单" width="480px" destroy-on-close>
      <div class="audit-head">
        <span>报工单号</span>
        <code class="report-no">{{ auditDialog.reportNo }}</code>
      </div>
      <el-form label-width="90px">
        <el-form-item label="审核结果">
          <el-radio-group v-model="auditDialog.status">
            <el-radio :value="1">通过</el-radio>
            <el-radio :value="2">驳回</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="审核意见">
          <el-input
            v-model="auditDialog.remark"
            type="textarea"
            :rows="3"
            placeholder="驳回时建议填写原因"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="auditDialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="auditing" @click="handleAudit">确认审核</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search } from '@element-plus/icons-vue'
import {
  pageReports,
  createReport,
  auditReport,
  deleteReport,
} from '@/api/report'
import { pageWorkOrders } from '@/api/workorder'
import { deptTree } from '@/api/dept'
import { toTreeOptions } from '@/utils/tree'

// 状态码与后端 reportService.STATUS 保持一致
const STATUS_MAP = {
  0: { label: '待审核', type: 'warning' },
  1: { label: '已通过', type: 'success' },
  2: { label: '已驳回', type: 'danger' },
}

const loading = ref(false)
const submitting = ref(false)
const auditing = ref(false)
const list = ref([])
const total = ref(0)
const deptOptions = ref([])
const workOrders = ref([])
const orderLoading = ref(false)

const query = reactive({ page: 1, pageSize: 10, keyword: '', status: '', deptId: null })

const formRef = ref()
const dialog = reactive({ visible: false })
const form = reactive({
  workOrderId: null,
  reportQty: 1,
  qualifiedQty: 1,
  defectQty: 0,
  reportDate: todayStr(),
  remark: '',
})

const rules = {
  workOrderId: [{ required: true, message: '请选择关联工单', trigger: 'change' }],
  reportQty: [{ required: true, message: '请输入报工数量', trigger: 'blur' }],
  reportDate: [{ required: true, message: '请选择报工日期', trigger: 'change' }],
}

const auditDialog = reactive({ visible: false, id: null, reportNo: '', status: 1, remark: '' })

function todayStr() {
  const d = new Date()
  const pad = (v) => String(v).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function qualifiedRate(row) {
  const qty = Number(row.report_qty) || 0
  if (!qty) return 0
  return Number(((Number(row.qualified_qty) / qty) * 100).toFixed(1))
}

async function loadList() {
  loading.value = true
  try {
    const data = await pageReports({
      page: query.page,
      pageSize: query.pageSize,
      keyword: query.keyword || undefined,
      status: query.status === '' ? undefined : query.status,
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
    const tree = await deptTree()
    deptOptions.value = toTreeOptions(tree || [], 'dept_name')
  } catch (e) {
    // 忽略
  }
}

async function loadWorkOrders() {
  orderLoading.value = true
  try {
    const data = await pageWorkOrders({ page: 1, pageSize: 100 })
    workOrders.value = data.list || []
  } finally {
    orderLoading.value = false
  }
}

function openCreate() {
  Object.assign(form, {
    workOrderId: null,
    reportQty: 1,
    qualifiedQty: 1,
    defectQty: 0,
    reportDate: todayStr(),
    remark: '',
  })
  dialog.visible = true
  loadWorkOrders()
}

// 任一数量变化时，保持「合格 + 不良 = 报工」的约束
function syncDefect() {
  const qty = Number(form.reportQty) || 0
  const qualified = Number(form.qualifiedQty) || 0
  form.defectQty = Math.max(0, qty - qualified)
}

function syncQualified() {
  const qty = Number(form.reportQty) || 0
  const defect = Number(form.defectQty) || 0
  form.qualifiedQty = Math.max(0, qty - defect)
}

async function handleSubmit() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  if (form.qualifiedQty + form.defectQty !== form.reportQty) {
    ElMessage.warning('合格数量 + 不良数量必须等于报工数量')
    return
  }

  submitting.value = true
  try {
    await createReport({
      workOrderId: form.workOrderId,
      reportQty: form.reportQty,
      qualifiedQty: form.qualifiedQty,
      defectQty: form.defectQty,
      reportDate: form.reportDate,
      remark: form.remark.trim() || null,
    })
    ElMessage.success('报工成功，等待审核')
    dialog.visible = false
    loadList()
  } finally {
    submitting.value = false
  }
}

function openAudit(row) {
  auditDialog.id = row.id
  auditDialog.reportNo = row.report_no
  auditDialog.status = 1
  auditDialog.remark = ''
  auditDialog.visible = true
}

async function handleAudit() {
  auditing.value = true
  try {
    await auditReport(auditDialog.id, {
      status: auditDialog.status,
      remark: auditDialog.remark.trim() || null,
    })
    ElMessage.success('审核完成')
    auditDialog.visible = false
    loadList()
  } finally {
    auditing.value = false
  }
}

async function handleDelete(row) {
  try {
    await ElMessageBox.confirm(`确认删除报工单「${row.report_no}」？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch (e) {
    return
  }
  await deleteReport(row.id)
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
.report-no {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  color: #2448b8;
  background: #eef3ff;
  padding: 3px 8px;
  border-radius: 6px;
  font-weight: 600;
}

.two-line {
  display: flex;
  flex-direction: column;
  line-height: 1.35;
}

.two-line strong {
  font-size: 13px;
  font-weight: 600;
}

.two-line span {
  font-size: 11.5px;
  color: #8a94a6;
}

.ok-text {
  color: #0f9f6e;
  font-weight: 600;
}

.bad-text {
  color: #e5484d;
  font-weight: 600;
}

.rate-low {
  color: #d97706;
  font-weight: 600;
}

.form-tip {
  margin: 4px 0 0;
  font-size: 12px;
  color: #d97706;
}

.audit-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
  font-size: 13px;
  color: #6b7280;
}
</style>
