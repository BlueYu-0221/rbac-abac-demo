import { get, post, put, del } from './request'

export const deptTree = () => get('/sys/dept/tree')
// 按当前用户数据权限裁剪后的部门树（用于业务单据选择部门）
export const scopedDeptTree = () => get('/sys/dept/tree', { scoped: 1 })
export const deptList = () => get('/sys/dept/list')
export const getDept = (id) => get(`/sys/dept/${id}`)
export const createDept = (data) => post('/sys/dept', data)
export const updateDept = (id, data) => put(`/sys/dept/${id}`, data)
export const deleteDept = (id) => del(`/sys/dept/${id}`)
