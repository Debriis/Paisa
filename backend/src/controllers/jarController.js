const jarService = require('../services/jarService');

async function list(req, res, next) {
  try { res.json({ jars: await jarService.list(req.userId) }); } catch (e) { next(e); }
}
async function create(req, res, next) {
  try {
    const { name, kind, target } = req.body || {};
    const j = await jarService.create(req.userId, name, kind, target);
    res.status(201).json({ jar: j });
  } catch (e) { next(e); }
}
async function transfer(req, res, next) {
  try {
    const { from_jar_id, to_jar_id, amount, reason } = req.body || {};
    const r = await jarService.transfer(req.userId, from_jar_id, to_jar_id, amount, reason, req.body.request_id);
    res.json(r);
  } catch (e) { next(e); }
}
async function addToSavings(req, res, next) {
  try {
    const r = await jarService.addToSavings(req.userId, req.body.amount, req.body.request_id);
    res.json(r);
  } catch (e) { next(e); }
}
async function lock(req, res, next) {
  try {
    const j = await jarService.setLock(req.userId, req.params.id, !!req.body.locked);
    res.json({ jar: j });
  } catch (e) { next(e); }
}
async function history(req, res, next) {
  try { res.json({ history: await jarService.allocationHistory(req.userId) }); } catch (e) { next(e); }
}
module.exports = { list, create, transfer, addToSavings, lock, history };
