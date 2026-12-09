import { get, post, put, del } from './request'

export const menuTree = () => get('/sys/menu/tree')
export const menuList = () => get('/sys/menu/list')
export const getMenu = (id) => get(`/sys/menu/${id}`)
export const createMenu = (data) => post('/sys/menu', data)
export const updateMenu = (id, data) => put(`/sys/menu/${id}`, data)
export const deleteMenu = (id) => del(`/sys/menu/${id}`)
