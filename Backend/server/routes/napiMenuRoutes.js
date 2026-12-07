const express = require('express');
const etelController = require('../controllers/etelController');
const { validateSetNapiMenu } = require('../middlewares/validateEtel');

const router = express.Router();

router.get('/', etelController.getDailyMenu);
router.put('/', validateSetNapiMenu, etelController.setDailyMenu);
router.post('/', validateSetNapiMenu, etelController.setDailyMenu);
router.delete('/', etelController.deleteDailyMenu);

module.exports = router;
