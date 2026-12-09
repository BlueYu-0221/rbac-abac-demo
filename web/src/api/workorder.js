import { get, post, put, del } from './request'

export const pageWorkOrders = (params) => get('/mes/workorder/page', params)
export const getWorkOrder = (id) => get(`/mes/workorder/${id}`)
export const createWorkOrder = (data) => post('/mes/workorder', data)
export const updateWorkOrder = (id, data) => put(`/mes/workorder/${id}`, data)
export const deleteWorkOrder = (id) => del(`/mes/workorder/${id}`)
