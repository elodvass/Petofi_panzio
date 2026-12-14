const express = require('express');
const etelController = require('../controllers/etelController');
const { authorizeRoles } = require('../middlewares/authorizeRoles');
const { validateCreateEtel, validateUpdateEtel } = require('../middlewares/validateEtel');

const router = express.Router();

router.get('/', etelController.getAll);
router.get('/napi-menu', etelController.getDailyMenu);
router.get('/:id', etelController.getById);
router.post('/', authorizeRoles('admin'), validateCreateEtel, etelController.create);
router.put('/:id', authorizeRoles('admin'), validateUpdateEtel, etelController.update);
router.delete('/:id', authorizeRoles('admin'), etelController.remove);

module.exports = router;
