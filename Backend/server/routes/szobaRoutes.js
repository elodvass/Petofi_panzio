const express = require('express');
const szobaController = require('../controllers/szobaController');
const {
    validateCreateSzoba,
    validateUpdateSzoba,
    validateSzobaAllapot
} = require('../middlewares/validateSzoba');

const router = express.Router();

router.get('/', szobaController.getAll);
router.get('/:id', szobaController.getById);
router.post('/', validateCreateSzoba, szobaController.create);
router.put('/:id', validateUpdateSzoba, szobaController.update);
router.patch('/:id/allapot', validateSzobaAllapot, szobaController.updateStatus);
router.delete('/:id', szobaController.remove);

module.exports = router;
