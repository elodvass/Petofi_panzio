const express = require('express');
const etelController = require('../controllers/etelController');
const { authorizeRoles } = require('../middlewares/authorizeRoles');
const { validateSetNapiMenu } = require('../middlewares/validateEtel');

const router = express.Router();

router.get('/', etelController.getDailyMenu);
router.put('/', authorizeRoles('admin'), validateSetNapiMenu, etelController.setDailyMenu);
router.post('/', authorizeRoles('admin'), validateSetNapiMenu, etelController.setDailyMenu);
router.delete('/', authorizeRoles('admin'), etelController.deleteDailyMenu);

module.exports = router;
