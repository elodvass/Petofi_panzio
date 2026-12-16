const express = require('express');
const etelController = require('../controllers/etelController');
const { authorizeRoles } = require('../middlewares/authorizeRoles');
const {
    validateEtelQuery,
    validateCreateEtel,
    validateUpdateEtel
} = require('../middlewares/validateEtel');

const router = express.Router();

router.get('/', validateEtelQuery, etelController.getAll);
router.get('/:id', etelController.getById);
router.post('/', authorizeRoles('admin'), validateCreateEtel, etelController.create);
router.put('/:id', authorizeRoles('admin'), validateUpdateEtel, etelController.update);
router.delete('/:id', authorizeRoles('admin'), etelController.remove);

module.exports = router;
