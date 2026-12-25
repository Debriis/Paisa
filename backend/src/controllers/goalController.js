const goalService = require('../services/goalService');

async function list(req, res, next) { try { res.json({ goals: await goalService.list(req.userId) }); } catch (e) { next(e); } }
async function create(req, res, next) { try { const g = await goalService.create(req.userId, req.body || {}); res.status(201).json({ goal: g }); } catch (e) { next(e); } }
async function update(req, res, next) { try { const g = await goalService.update(req.userId, req.params.id, req.body || {}); if (!g) return res.status(404).json({ error: 'Not found' }); res.json({ goal: g }); } catch (e) { next(e); } }
async function remove(req, res, next) { try { const ok = await goalService.remove(req.userId, req.params.id); if (!ok) return res.status(404).json({ error: 'Not found' }); res.json({ ok: true }); } catch (e) { next(e); } }
module.exports = { list, create, update, remove };
