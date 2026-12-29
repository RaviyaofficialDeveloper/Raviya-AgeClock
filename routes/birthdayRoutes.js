'use strict';

const express = require('express');
const router = express.Router();
const birthdayController = require('../controllers/birthdayController');
const { requireAuth, requireDB } = require('../middleware/auth');
const { uploadLogo, uploadBackground } = require('../middleware/upload');
const { uploadLimiter } = require('../middleware/rateLimit');

// Protect all birthday endpoints
router.use(requireDB, requireAuth);

router.get('/', birthdayController.listBirthdays);
router.post('/', birthdayController.createBirthday);
router.get('/:id', birthdayController.getBirthday);
router.put('/:id', birthdayController.updateBirthday);
router.delete('/:id', birthdayController.deleteBirthday);

// Separate Logo & Background image endpoints
router.post('/:id/logo', uploadLimiter, uploadLogo, birthdayController.uploadLogo);
router.delete('/:id/logo', birthdayController.deleteLogo);

router.post('/:id/background', uploadLimiter, uploadBackground, birthdayController.uploadBackground);
router.delete('/:id/background', birthdayController.deleteBackground);

module.exports = router;
