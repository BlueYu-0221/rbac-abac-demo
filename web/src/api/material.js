import { get, post, put, del } from './request'

export const pageMaterials = (params) => get('/mes/material/page', params)
export const getMaterial = (id) => get(`/mes/material/${id}`)
export const createMaterial = (data) => post('/mes/material', data)
export const updateMaterial = (id, data) => put(`/mes/material/${id}`, data)
export const deleteMaterial = (id) => del(`/mes/material/${id}`)
