const express = require('express');
const kimutatasController = require('../controllers/kimutatasController');
const { authorizeRoles } = require('../middlewares/authorizeRoles');

const router = express.Router();

// Kizárólag Adminisztrátor kérheti le a kimutatásokat
router.use(authorizeRoles('admin'));

router.get('/', kimutatasController.getSummary);

module.exports = router;
