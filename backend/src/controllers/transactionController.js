const transactionService = require('../services/transactionService');
const categoryService = require('../services/categoryService');

async function list(req, res, next) {
  try {
    const txs = await transactionService.listTransactions(req.userId, req.query || {});
    res.json({ transactions: txs });
  } catch (e) { next(e); }
}
async function create(req, res, next) {
  try {
    const r = await transactionService.createTransaction(req.userId, req.body || {}, { evidence: 'manual' });
    res.status(201).json(r);
  } catch (e) { next(e); }
}
async function update(req, res, next) {
  try {
    const tx = await transactionService.updateTransaction(req.userId, req.params.id, req.body || {});
    if (!tx) return res.status(404).json({ error: 'Not found' });
    res.json({ transaction: tx });
  } catch (e) { next(e); }
}
async function remove(req, res, next) {
  try {
    const ok = await transactionService.deleteTransaction(req.userId, req.params.id);
    if (!ok) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  } catch (e) { next(e); }
}
async function balance(req, res, next) {
  try {
    const b = await transactionService.getBalance(req.userId);
    res.json(b);
  } catch (e) { next(e); }
}
async function categories(req, res, next) {
  try {
    const cats = await categoryService.listForUser(req.userId);
    res.json({ categories: cats });
  } catch (e) { next(e); }
}
async function ingest(req, res, next) {
  try {
    const { transactions } = req.body || {};
    if (!Array.isArray(transactions) || transactions.length>500) return res.status(400).json({error:'Select up to 500 detected entries'});
    const results = [];
    for (const t of (transactions || [])) {
      const r = await transactionService.createTransaction(req.userId, { ...t, source: t.source || 'ingestion' }, { evidence: t.evidence });
      results.push(r);
    }
    res.json({ results });
  } catch (e) { next(e); }
}
module.exports = { list, create, update, remove, balance, categories, ingest };
