const express = require('express');
const foglalasController = require('../controllers/foglalasController');
const { authorizeRoles } = require('../middlewares/authorizeRoles');
const {
    validateCreateFoglalas,
    validateFoglalasStatusz,
    validateVendegSzobaJelzes
} = require('../middlewares/validateFoglalas');

const router = express.Router();

router.get('/', authorizeRoles('vendeg', 'admin'), foglalasController.getAll);
router.get('/:id', authorizeRoles('vendeg', 'admin'), foglalasController.getById);
router.post('/', authorizeRoles('vendeg', 'admin'), validateCreateFoglalas, foglalasController.create);
router.put('/:id/statusz', authorizeRoles('vendeg', 'admin'), validateFoglalasStatusz, foglalasController.updateStatus);
router.put('/:id/szoba-allapot', authorizeRoles('vendeg', 'admin'), validateVendegSzobaJelzes, foglalasController.notifyRoomState);
router.delete('/:id', authorizeRoles('admin'), foglalasController.remove);

module.exports = router;
