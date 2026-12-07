const express = require('express');
const kimutatasController = require('../controllers/kimutatasController');

const router = express.Router();

router.get('/', kimutatasController.getSummary);

module.exports = router;
