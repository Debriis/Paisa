const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const c = require('../controllers/simulationController');
router.use(requireAuth);
router.post('/', c.simulate);
module.exports = router;
