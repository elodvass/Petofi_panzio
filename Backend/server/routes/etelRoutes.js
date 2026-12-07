const express = require('express');
const etelController = require('../controllers/etelController');
const { validateCreateEtel, validateUpdateEtel } = require('../middlewares/validateEtel');

const router = express.Router();

router.get('/', etelController.getAll);
router.get('/napi-menu', etelController.getDailyMenu);
router.get('/:id', etelController.getById);
router.post('/', validateCreateEtel, etelController.create);
router.put('/:id', validateUpdateEtel, etelController.update);
router.delete('/:id', etelController.remove);

module.exports = router;
