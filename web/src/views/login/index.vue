<template>
  <div class="login-page">
    <div class="login-panel">
      <section class="intro">
        <div class="intro-bg"></div>
        <div class="intro-content">
          <div class="intro-logo">R</div>
          <h1>RBAC 权限管理平台</h1>
          <p class="intro-desc">
            基于角色与数据范围的权限演示系统，覆盖用户、角色、菜单、部门与 MES 工单数据权限。
          </p>

          <ul class="feature-list">
            <li>
              <span class="feature-icon"><el-icon><UserFilled /></el-icon></span>
              <div>
                <strong>RBAC 角色权限</strong>
                <p>角色绑定菜单与操作权限，按钮级授权控制</p>
              </div>
            </li>
            <li>
              <span class="feature-icon"><el-icon><DataAnalysis /></el-icon></span>
              <div>
                <strong>数据范围隔离</strong>
                <p>全部 / 本部门及下级 / 本部门 / 仅本人 / 自定义</p>
              </div>
            </li>
            <li>
              <span class="feature-icon"><el-icon><Tickets /></el-icon></span>
              <div>
                <strong>MES 工单演示</strong>
                <p>同一接口按登录角色自动过滤可见工单数据</p>
              </div>
            </li>
          </ul>

          <p class="intro-footer">Vue 3 + Element Plus · Express + MySQL</p>
        </div>
      </section>

      <section class="form-side">
        <div class="form-box">
          <h2>欢迎登录</h2>
          <p class="form-subtitle">使用演示账号体验不同角色的数据权限</p>

          <el-form
            ref="formRef"
            :model="form"
            :rules="rules"
            label-position="top"
            size="large"
            @keyup.enter="handleLogin"
          >
            <el-form-item label="账号" prop="username">
              <el-input v-model="form.username" placeholder="请输入账号" :prefix-icon="User" clearable />
            </el-form-item>
            <el-form-item label="密码" prop="password">
              <el-input
                v-model="form.password"
                type="password"
                placeholder="请输入密码"
                :prefix-icon="Lock"
                show-password
              />
            </el-form-item>
            <el-button type="primary" class="login-btn" :loading="loading" @click="handleLogin">
              登录
            </el-button>
          </el-form>

          <div class="demo-accounts">
            <div class="demo-title">
              <span>快速填入演示账号</span>
              <span class="text-muted">密码统一 admin123</span>
            </div>
            <div class="account-list">
              <button
                v-for="item in demoAccounts"
                :key="item.username"
                type="button"
                class="account-item"
                @click="fillAccount(item)"
              >
                <span class="account-avatar" :style="{ background: item.color }">
                  {{ item.username.slice(0, 1).toUpperCase() }}
                </span>
                <span class="account-meta">
                  <strong>{{ item.username }}</strong>
                  <small>{{ item.label }}</small>
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { User, Lock } from '@element-plus/icons-vue'
import { useUserStore } from '@/stores/user'

const route = useRoute()
const router = useRouter()
const store = useUserStore()

const formRef = ref()
const loading = ref(false)
const form = reactive({ username: 'admin', password: 'admin123' })

const rules = {
  username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

const demoAccounts = [
  { username: 'admin', label: '超级管理员 · 全部数据', color: '#3563e9' },
  { username: 'leaderA', label: '车间主管 · 本部门及下级', color: '#f59e0b' },
  { username: 'workerA', label: '操作工 · 仅本人数据', color: '#10b981' },
  { username: 'inspector', label: '光学质检员 · 自定义部门', color: '#8b5cf6' },
]

function fillAccount(item) {
  form.username = item.username
  form.password = 'admin123'
}

async function handleLogin() {
  if (loading.value) return
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return

  loading.value = true
  try {
    await store.login({ username: form.username.trim(), password: form.password })
    ElMessage.success('登录成功')
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
    router.replace(redirect)
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 28px;
  background:
    radial-gradient(900px 500px at 8% 10%, rgba(53, 99, 233, 0.16), transparent 60%),
    radial-gradient(700px 500px at 95% 90%, rgba(139, 92, 246, 0.14), transparent 60%),
    #eef2f9;
}

.login-panel {
  width: 100%;
  max-width: 1040px;
  min-height: 600px;
  display: grid;
  grid-template-columns: 1.05fr 1fr;
  background: #fff;
  border-radius: 22px;
  overflow: hidden;
  box-shadow: 0 28px 70px rgba(16, 26, 46, 0.18);
}

.intro {
  position: relative;
  color: #fff;
  padding: 48px 46px;
  display: flex;
  overflow: hidden;
  background: #0e1729;
}

.intro-bg {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(420px 320px at 15% 5%, rgba(79, 124, 255, 0.55), transparent 65%),
    radial-gradient(420px 380px at 100% 95%, rgba(139, 92, 246, 0.45), transparent 65%),
    linear-gradient(160deg, #101a2e, #0b1220);
}

.intro-content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
}

.intro-logo {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  font-size: 24px;
  font-weight: 700;
  background: linear-gradient(135deg, #4f7cff, #8b5cf6);
  box-shadow: 0 10px 26px rgba(79, 124, 255, 0.45);
}

.intro h1 {
  margin: 26px 0 10px;
  font-size: 28px;
  letter-spacing: 1px;
}

.intro-desc {
  margin: 0;
  color: #aab8d4;
  font-size: 14px;
  line-height: 1.8;
}

.feature-list {
  list-style: none;
  padding: 0;
  margin: 34px 0 0;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.feature-list li {
  display: flex;
  gap: 14px;
}

.feature-icon {
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  border-radius: 11px;
  display: grid;
  place-items: center;
  font-size: 18px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #8fb0ff;
}

.feature-list strong {
  font-size: 14px;
  font-weight: 600;
}

.feature-list p {
  margin: 5px 0 0;
  font-size: 12.5px;
  color: #93a2bf;
  line-height: 1.6;
}

.intro-footer {
  margin-top: auto;
  padding-top: 30px;
  font-size: 12px;
  color: #66799c;
  letter-spacing: 0.5px;
}

.form-side {
  display: grid;
  place-items: center;
  padding: 44px;
}

.form-box {
  width: 100%;
  max-width: 360px;
}

.form-box h2 {
  margin: 0;
  font-size: 26px;
}

.form-subtitle {
  margin: 8px 0 28px;
  color: #8a94a6;
  font-size: 13px;
}

.login-btn {
  width: 100%;
  height: 44px;
  font-size: 15px;
  letter-spacing: 2px;
  margin-top: 4px;
  border-radius: 10px;
  background: linear-gradient(135deg, #3563e9, #4f7cff);
  border: none;
}

.login-btn:hover {
  background: linear-gradient(135deg, #2c55d4, #3f6ff0);
}

.demo-accounts {
  margin-top: 30px;
  padding-top: 22px;
  border-top: 1px dashed #e3e8f2;
}

.demo-title {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #6b7280;
  margin-bottom: 12px;
}

.account-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.account-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid #edf0f6;
  background: #fafbfe;
  cursor: pointer;
  text-align: left;
  transition: all 0.15s;
}

.account-item:hover {
  border-color: #bcd0ff;
  background: #f4f8ff;
  transform: translateX(2px);
}

.account-avatar {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  display: grid;
  place-items: center;
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  flex-shrink: 0;
}

.account-meta {
  display: flex;
  flex-direction: column;
  line-height: 1.3;
}

.account-meta strong {
  font-size: 13px;
  color: #253047;
}

.account-meta small {
  font-size: 11px;
  color: #8a94a6;
}

@media (max-width: 860px) {
  .login-panel {
    grid-template-columns: 1fr;
    min-height: auto;
  }
  .intro {
    display: none;
  }
  .form-side {
    padding: 34px 26px;
  }
}
</style>
