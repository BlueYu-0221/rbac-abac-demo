const svc = require('../service/mesDashboardService');
const { ok } = require('../utils/response');

async function overview(req, res, next) {
  try { return ok(res, await svc.overview(req.user)); } catch (e) { next(e); }
}

async function workshopOutput(req, res, next) {
  try { return ok(res, await svc.workshopOutput(req.user)); } catch (e) { next(e); }
}

async function trend(req, res, next) {
  try { return ok(res, await svc.trend(req.user, req.query.days)); } catch (e) { next(e); }
}

async function reportStatus(req, res, next) {
  try { return ok(res, await svc.reportStatus(req.user)); } catch (e) { next(e); }
}

async function lowStock(req, res, next) {
  try { return ok(res, await svc.lowStock()); } catch (e) { next(e); }
}

module.exports = { overview, workshopOutput, trend, reportStatus, lowStock };
