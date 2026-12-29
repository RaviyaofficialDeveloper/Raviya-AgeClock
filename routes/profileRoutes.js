'use strict';

const express = require('express');
const router = express.Router();
const profileController = require('../controllers/profileController');
const { requireAuth, requireDB } = require('../middleware/auth');

router.use(requireDB, requireAuth);

router.get('/', profileController.getProfile);
router.put('/', profileController.updateProfile);
router.put('/password', profileController.changePassword);
router.delete('/', profileController.deleteAccount);

module.exports = router;
