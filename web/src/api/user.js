import { get, post, put, del } from './request'

export const pageUsers = (params) => get('/sys/user/page', params)
export const getUser = (id) => get(`/sys/user/${id}`)
export const createUser = (data) => post('/sys/user', data)
export const updateUser = (id, data) => put(`/sys/user/${id}`, data)
export const deleteUser = (id) => del(`/sys/user/${id}`)
export const resetUserPassword = (id, newPassword) =>
  put(`/sys/user/${id}/reset-password`, { newPassword })
