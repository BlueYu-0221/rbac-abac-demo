<template>
  <div v-loading="loading" class="page">
    <section class="hero">
      <div>
        <p class="hero-date">数据实时来自 mes_production_report / mes_work_order</p>
        <h1>MES 生产看板</h1>
        <p class="hero-desc">
          统计口径：仅计算<strong>已通过审核</strong>的报工单，并按当前账号的数据范围过滤。
        </p>
      </div>
      <div class="hero-badge">
        <span>当前可见产量</span>
        <strong>{{ overview.reportQty || 0 }}</strong>
        <small>已审核报工总量</small>
      </div>
    </section>

    <section class="stat-grid">
      <div v-for="item in statCards" :key="item.label" class="stat-card">
        <span class="stat-icon" :style="{ background: item.bg, color: item.color }">
          <el-icon :size="20"><component :is="item.icon" /></el-icon>
        </span>
        <div class="stat-info">
          <strong>{{ item.value }}</strong>
          <span>{{ item.label }}</span>
        </div>
        <span class="stat-hint">{{ item.hint }}</span>
      </div>
    </section>

    <div class="content-grid">
      <section class="page-card">
        <div class="card-head">
          <div>
            <h2>近 7 天报工趋势</h2>
            <p class="page-subtitle">按报工日期聚合，未产生报工的日期补 0</p>
          </div>
        </div>
        <div class="chart-bars">
          <div v-for="d in trendData" :key="d.date" class="bar-col">
            <div class="bar-track">
              <div
                class="bar-value"
                :style="{ height: barHeight(d.qty) }"
                :title="`${d.date} 报工 ${d.qty}，合格 ${d.qualified}`"
              ></div>
            </div>
            <span class="bar-label">{{ d.date.slice(5) }}</span>
          </div>
        </div>
        <p v-if="!trendData.length" class="text-muted empty-tip">暂无报工数据</p>
      </section>

      <section class="page-card">
        <div class="card-head">
          <div>
            <h2>各车间产量</h2>
            <p class="page-subtitle">GROUP BY dept_id 聚合已审核报工</p>
          </div>
        </div>
        <div class="rank-list">
          <div v-for="item in workshopData" :key="item.dept_id" class="rank-item">
            <div class="rank-top">
              <span>{{ item.dept_name || '未分配车间' }}</span>
              <strong>{{ item.qty }}</strong>
            </div>
            <div class="rank-track">
              <div class="rank-fill" :style="{ width: percent(item.qty, maxWorkshopQty) }"></div>
            </div>
            <span class="rank-sub">合格 {{ item.qualified }}</span>
          </div>
          <p v-if="!workshopData.length" class="text-muted empty-tip">暂无产量数据</p>
        </div>
      </section>
    </div>

    <div class="content-grid">
      <section class="page-card">
        <div class="card-head">
          <div>
            <h2>报工审核状态</h2>
            <p class="page-subtitle">待审核 / 已通过 / 已驳回分布</p>
          </div>
        </div>
        <div class="status-list">
          <div v-for="item in statusData" :key="item.status" class="status-item">
            <div class="status-top">
              <el-tag :type="item.type" size="small" effect="light">{{ item.label }}</el-tag>
              <span class="status-count">{{ item.count }} 单</span>
            </div>
            <el-progress
              :percentage="percent(item.count, totalStatusCount, true)"
              :stroke-width="8"
              :show-text="false"
              :color="item.color"
            />
          </div>
          <p v-if="!totalStatusCount" class="text-muted empty-tip">暂无报工单</p>
        </div>
      </section>

      <section class="page-card">
        <div class="card-head">
          <div>
            <h2>物料库存预警</h2>
            <p class="page-subtitle">当前库存低于安全库存的物料</p>
          </div>
          <el-button text type="primary" @click="router.push('/mes/material')">
            去物料管理
          </el-button>
        </div>
        <div class="low-list">
          <div v-for="item in lowStockData" :key="item.id" class="low-item">
            <div>
              <strong>{{ item.material_name }}</strong>
              <code class="material-code">{{ item.material_code }}</code>
            </div>
            <div class="low-right">
              <span class="low-qty">
                {{ item.stock_qty }} <em>/ {{ item.safety_stock }} {{ item.unit || '' }}</em>
              </span>
              <el-tag type="danger" size="small" effect="light">缺 {{ item.shortage }}</el-tag>
            </div>
          </div>
          <p v-if="!lowStockData.length" class="text-muted empty-tip">库存充足，暂无预警</p>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  getOverview,
  getWorkshopOutput,
  getTrend,
  getReportStatus,
  getLowStock,
} from '@/api/mesDashboard'

const router = useRouter()
const loading = ref(false)

const overview = ref({})
const trendData = ref([])
const workshopData = ref([])
const statusData = ref([])
const lowStockData = ref([])

const STATUS_META = {
  0: { label: '待审核', type: 'warning', color: '#d97706' },
  1: { label: '已通过', type: 'success', color: '#0f9f6e' },
  2: { label: '已驳回', type: 'danger', color: '#e5484d' },
}

const qualifiedRate = computed(() => Number(overview.value.qualifiedRate) || 0)

const statCards = computed(() => [
  {
    label: '工单总数',
    value: overview.value.workOrderTotal ?? 0,
    hint: '当前数据范围内可见的工单',
    icon: 'Tickets',
    bg: '#eef3ff',
    color: '#3563e9',
  },
  {
    label: '审核通过产量',
    value: overview.value.reportQty ?? 0,
    hint: '仅统计已通过审核的报工',
    icon: 'DataAnalysis',
    bg: '#e8f8f1',
    color: '#10b981',
  },
  {
    label: '良品率',
    value: `${qualifiedRate.value}%`,
    hint: '合格数量 / 报工总量',
    icon: 'CircleCheck',
    bg: '#f3ecff',
    color: '#8b5cf6',
  },
  {
    label: '待审核报工',
    value: overview.value.pendingReports ?? 0,
    hint: `物料预警 ${overview.value.lowStockCount ?? 0} 项`,
    icon: 'Warning',
    bg: '#fff5e8',
    color: '#f59e0b',
  },
])

const maxTrendQty = computed(() =>
  Math.max(1, ...trendData.value.map((d) => Number(d.qty) || 0)),
)

const maxWorkshopQty = computed(() =>
  Math.max(1, ...workshopData.value.map((d) => Number(d.qty) || 0)),
)

const totalStatusCount = computed(() =>
  statusData.value.reduce((sum, item) => sum + (Number(item.count) || 0), 0),
)

function percent(value, max, integer = false) {
  const v = Number(value) || 0
  const m = Number(max) || 0
  if (!m) return 0
  const p = (v / m) * 100
  return integer ? Math.round(p) : `${Math.max(2, (v / m) * 100)}%`
}

function barHeight(qty) {
  const v = Number(qty) || 0
  if (!v) return '2px'
  return `${Math.max(6, (v / maxTrendQty.value) * 100)}%`
}

async function loadAll() {
  loading.value = true
  try {
    const [ov, trend, workshop, status, low] = await Promise.all([
      getOverview(),
      getTrend(7),
      getWorkshopOutput(),
      getReportStatus(),
      getLowStock(),
    ])
    overview.value = ov || {}
    trendData.value = trend || []
    workshopData.value = workshop || []
    lowStockData.value = low || []

    // 状态分布固定展示三种状态，缺失的补 0
    const statusMap = new Map((status || []).map((s) => [Number(s.status), Number(s.count)]))
    statusData.value = [0, 1, 2].map((code) => ({
      status: code,
      label: STATUS_META[code].label,
      type: STATUS_META[code].type,
      color: STATUS_META[code].color,
      count: statusMap.get(code) || 0,
    }))
  } finally {
    loading.value = false
  }
}

onMounted(loadAll)
</script>

<style scoped>
.hero {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 24px;
  padding: 26px 30px;
  border-radius: 16px;
  color: #fff;
  background: linear-gradient(120deg, #16233c 0%, #1d3566 55%, #2d4f9e 100%);
  box-shadow: 0 12px 30px rgba(22, 35, 60, 0.2);
}

.hero-date {
  margin: 0 0 8px;
  font-size: 12px;
  color: #9fb2d6;
  letter-spacing: 0.5px;
}

.hero h1 {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
}

.hero-desc {
  margin: 10px 0 0;
  font-size: 13px;
  color: #b9c8e6;
}

.hero-desc strong {
  color: #fff;
}

.hero-badge {
  min-width: 190px;
  padding: 16px 20px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.16);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hero-badge span,
.hero-badge small {
  font-size: 12px;
  color: #a9bde0;
}

.hero-badge strong {
  font-size: 28px;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}

.stat-card {
  background: #fff;
  border-radius: 12px;
  padding: 16px;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 12px;
  align-items: center;
  box-shadow: 0 1px 3px rgba(16, 26, 46, 0.06);
}

.stat-icon {
  width: 42px;
  height: 42px;
  border-radius: 11px;
  display: grid;
  place-items: center;
}

.stat-info {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}

.stat-info strong {
  font-size: 22px;
  font-weight: 650;
}

.stat-info span {
  font-size: 12.5px;
  color: #6b7280;
}

.stat-hint {
  grid-column: 1 / -1;
  font-size: 11.5px;
  color: #9aa3b2;
  border-top: 1px dashed #eef1f6;
  padding-top: 10px;
}

.content-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 14px;
}

.card-head h2 {
  margin: 0;
  font-size: 15.5px;
  font-weight: 600;
}

.card-head .page-subtitle {
  margin-top: 4px;
}

.chart-bars {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  height: 210px;
  padding: 8px 4px 0;
}

.bar-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 100%;
  gap: 6px;
}

.bar-track {
  flex: 1;
  width: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.bar-value {
  width: 70%;
  max-width: 34px;
  border-radius: 6px 6px 3px 3px;
  background: linear-gradient(180deg, #6b93ff, #3563e9);
  transition: height 0.3s ease;
}

.bar-label {
  font-size: 11px;
  color: #8a94a6;
}

.rank-list,
.status-list,
.low-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.rank-top {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  margin-bottom: 5px;
}

.rank-top strong {
  color: #2448b8;
}

.rank-track {
  height: 8px;
  border-radius: 999px;
  background: #eef1f6;
  overflow: hidden;
}

.rank-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #4f7cff, #8b5cf6);
}

.rank-sub {
  font-size: 11.5px;
  color: #8a94a6;
}

.status-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.status-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12.5px;
}

.status-count {
  color: #6b7280;
}

.low-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding-bottom: 10px;
  border-bottom: 1px dashed #eef1f6;
}

.low-item:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.low-item strong {
  font-size: 13px;
  font-weight: 600;
}

.material-code {
  margin-left: 8px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  color: #2448b8;
  background: #eef3ff;
  padding: 2px 6px;
  border-radius: 5px;
}

.low-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.low-qty {
  font-size: 13px;
  font-weight: 600;
  color: #e5484d;
}

.low-qty em {
  font-style: normal;
  font-weight: 400;
  color: #8a94a6;
  font-size: 11.5px;
}

.empty-tip {
  font-size: 12.5px;
  margin: 6px 0;
}

@media (max-width: 1180px) {
  .stat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .content-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 860px) {
  .hero {
    flex-direction: column;
    align-items: flex-start;
  }
  .hero-badge {
    min-width: 100%;
  }
  .stat-grid {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
