const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const c = require('../controllers/profileController');
router.use(requireAuth);
router.get('/', c.getProfile);
router.put('/', c.updateProfile);
router.post('/onboarding', c.onboarding);
module.exports = router;
