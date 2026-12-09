import { get, post, put, del } from './request'

export const listRoles = () => get('/sys/role/list')
export const pageRoles = (params) => get('/sys/role/page', params)
export const getRole = (id) => get(`/sys/role/${id}`)
export const createRole = (data) => post('/sys/role', data)
export const updateRole = (id, data) => put(`/sys/role/${id}`, data)
export const deleteRole = (id) => del(`/sys/role/${id}`)
