import { get, post, del } from './request'

export const pageReports = (params) => get('/mes/report/page', params)
export const createReport = (data) => post('/mes/report', data)
export const auditReport = (id, data) => post(`/mes/report/${id}/audit`, data)
export const deleteReport = (id) => del(`/mes/report/${id}`)
