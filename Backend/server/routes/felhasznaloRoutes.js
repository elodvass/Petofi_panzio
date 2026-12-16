const express = require('express');
const felhasznaloController = require('../controllers/felhasznaloController');
const { authorizeRoles } = require('../middlewares/authorizeRoles');
const { validateSzerepkor } = require('../middlewares/validateFelhasznalo');

const router = express.Router();

// Kizárólag Adminisztrátor kezelheti a felhasználókat és szerepköreiket
router.use(authorizeRoles('admin'));

router.get('/', felhasznaloController.getAll);
router.get('/:id', felhasznaloController.getById);
router.put('/:id/szerepkor', validateSzerepkor, felhasznaloController.updateRole);
router.delete('/:id', felhasznaloController.remove);

module.exports = router;
