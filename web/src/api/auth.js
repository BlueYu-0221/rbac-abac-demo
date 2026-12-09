import { get, post } from './request'

export const login = (data) => post('/auth/login', data)
export const logout = () => post('/auth/logout')
export const getProfile = () => get('/auth/profile')
