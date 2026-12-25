const multer = require('multer');
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
const statementService = require('../services/statementService');
const transactionService = require('../services/transactionService');
const fs = require('fs');
const path = require('path');
const os = require('os');

async function uploadStatement(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ error: 'file required' });
    const name = req.file.originalname.toLowerCase();
    if (name.endsWith('.csv')) {
      const rows = statementService.parseCSV(req.file.buffer);
      return res.json({ rows, count: rows.length });
    }
    if (name.endsWith('.pdf')) {
      if (req.file.buffer.subarray(0,5).toString() !== '%PDF-') return res.status(400).json({error:'Invalid PDF'});
      const tmp = path.join(os.tmpdir(), require('node:crypto').randomUUID()+'.pdf');
      fs.writeFileSync(tmp, req.file.buffer);
      try { return res.json(await statementService.parsePDF(tmp)); } finally { fs.unlinkSync(tmp); }
    }
    return res.status(400).json({ error: 'Unsupported file type' });
  } catch (e) { next(e); }
}

async function commitImport(req, res, next) {
  try {
    const { transactions } = req.body || {};
    if (!Array.isArray(transactions) || !transactions.length || transactions.length > 2000) return res.status(400).json({error:'Select 1 to 2000 reviewed rows'});
    const normalized = transactions.map(statementService.normalizeRow);
    const results = [];
    for (const row of normalized) results.push(await transactionService.createTransaction(req.userId,row));
    res.json({ results });
  } catch (e) { next(e); }
}

module.exports = { upload: upload.single('file'), uploadStatement, commitImport };
