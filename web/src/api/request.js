import axios from 'axios'
import { ElMessage } from 'element-plus'

export const TOKEN_KEY = 'rbac_token'

const http = axios.create({
  baseURL: '/api',
  timeout: 15000,
})

http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

http.interceptors.response.use(
  (response) => {
    const body = response.data
    if (body && typeof body === 'object' && 'code' in body) {
      if (body.code === 0) return body.data
      if (!response.config.silent) {
        ElMessage.error(body.message || '请求失败')
      }
      return Promise.reject(new Error(body.message || '请求失败'))
    }
    return body
  },
  (error) => {
    const status = error.response?.status
    const message = error.response?.data?.message || error.message || '网络异常'

    if (status === 401) {
      localStorage.removeItem(TOKEN_KEY)
      ElMessage.error(message || '登录已过期，请重新登录')
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login'
      }
      return Promise.reject(error)
    }

    if (!error.config?.silent) {
      ElMessage.error(message)
    }
    return Promise.reject(error)
  },
)

export const get = (url, params, config = {}) => http.get(url, { params, ...config })
export const post = (url, data, config = {}) => http.post(url, data, config)
export const put = (url, data, config = {}) => http.put(url, data, config)
export const del = (url, params, config = {}) => http.delete(url, { params, ...config })

export default http
