const budgetService = require('../services/budgetService');
const categoryService = require('../services/categoryService');

async function list(req, res, next) {
  try { res.json({ budgets: await budgetService.list(req.userId) }); } catch (e) { next(e); }
}
async function status(req, res, next) {
  try { res.json({ status: await budgetService.status(req.userId) }); } catch (e) { next(e); }
}
async function upsert(req, res, next) {
  try {
    const { category, monthly_limit } = req.body || {};
    const cats = await categoryService.listForUser(req.userId);
    const cat = cats.find(c => c.name.toLowerCase() === String(category).toLowerCase());
    if (!cat) return res.status(404).json({ error: 'Category not found' });
    const b = await budgetService.upsert(req.userId, cat.id, monthly_limit,req.body.period);
    res.json({ budget: b });
  } catch (e) { next(e); }
}
async function remove(req, res, next) {
  try {
    const ok = await budgetService.remove(req.userId, req.params.id);
    if (!ok) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  } catch (e) { next(e); }
}
module.exports = { list, status, upsert, remove };
