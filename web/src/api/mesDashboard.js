import { get } from './request'

export const getOverview = () => get('/mes/dashboard/overview')
export const getWorkshopOutput = () => get('/mes/dashboard/workshop-output')
export const getTrend = (days = 7) => get('/mes/dashboard/trend', { days })
export const getReportStatus = () => get('/mes/dashboard/report-status')
export const getLowStock = () => get('/mes/dashboard/low-stock')
