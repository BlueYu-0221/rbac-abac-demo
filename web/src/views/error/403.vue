<template>
  <div class="error-page">
    <div class="code">403</div>
    <h1>没有访问权限</h1>
    <p>当前账号缺少该页面的权限，请联系管理员分配角色或菜单权限。</p>
    <div class="actions">
      <el-button type="primary" @click="router.replace('/dashboard')">返回工作台</el-button>
      <el-button @click="router.back()">返回上一页</el-button>
    </div>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router'

const router = useRouter()
</script>

<style scoped>
.error-page {
  min-height: 60vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 40px 20px;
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

.actions {
  display: flex;
  gap: 10px;
}
</style>
