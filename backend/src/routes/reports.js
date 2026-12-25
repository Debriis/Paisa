const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const c = require('../controllers/reportController');
router.use(requireAuth);
router.get('/weekly', c.weekly);
router.get('/monthly', c.monthly);
module.exports = router;
