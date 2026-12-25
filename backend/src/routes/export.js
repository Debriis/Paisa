const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const c = require('../controllers/exportController');
router.use(requireAuth);
router.get('/xlsx', c.exportXlsx);
module.exports = router;
