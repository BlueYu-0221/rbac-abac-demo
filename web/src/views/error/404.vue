<template>
  <div class="error-page">
    <div class="code">404</div>
    <h1>页面不存在</h1>
    <p>你访问的地址已被移除或从未存在。</p>
    <div class="actions">
      <el-button type="primary" @click="goHome">返回首页</el-button>
    </div>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const store = useUserStore()

function goHome() {
  router.replace(store.token ? '/dashboard' : '/login')
}
</script>

<style scoped>
.error-page {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 40px 20px;
  background: #f3f5fa;
}

.code {
  font-size: 96px;
  font-weight: 700;
  line-height: 1;
  background: linear-gradient(135deg, #3563e9, #8b5cf6);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

h1 {
  margin: 18px 0 8px;
  font-size: 22px;
}

p {
  margin: 0 0 24px;
  color: #8a94a6;
  font-size: 13.5px;
}
</style>
