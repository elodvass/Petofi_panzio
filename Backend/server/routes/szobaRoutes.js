const express = require('express');
const szobaController = require('../controllers/szobaController');
const { authorizeRoles } = require('../middlewares/authorizeRoles');
const {
    validateSzobaQuery,
    validateCreateSzoba,
    validateUpdateSzoba,
    validateSzobaAllapot
} = require('../middlewares/validateSzoba');

const router = express.Router();

router.get('/', validateSzobaQuery, szobaController.getAll);
router.get('/:id', szobaController.getById);
router.post('/', authorizeRoles('admin'), validateCreateSzoba, szobaController.create);
router.put('/:id', authorizeRoles('admin'), validateUpdateSzoba, szobaController.update);
router.put('/:id/allapot', authorizeRoles('takarito', 'admin'), validateSzobaAllapot, szobaController.updateStatus);
router.delete('/:id', authorizeRoles('admin'), szobaController.remove);

module.exports = router;
