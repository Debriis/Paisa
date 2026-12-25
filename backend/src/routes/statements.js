const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const c = require('../controllers/statementController');
router.use(requireAuth);
router.post('/upload', c.upload, c.uploadStatement);
router.post('/commit', c.commitImport);
module.exports = router;
