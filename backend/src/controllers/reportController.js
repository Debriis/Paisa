const reportService = require('../services/reportService');

async function weekly(req, res, next) { try { res.json(await reportService.weekly(req.userId)); } catch (e) { next(e); } }
async function monthly(req, res, next) { try { res.json(await reportService.monthly(req.userId)); } catch (e) { next(e); } }
module.exports = { weekly, monthly };
