const express = require('express');
const etkezesiRendelesController = require('../controllers/etkezesiRendelesController');
const { authorizeRoles } = require('../middlewares/authorizeRoles');
const {
    validateEtkezesiQuery,
    validateEtkezesiStatusz
} = require('../middlewares/validateEtkezesiRendeles');

const router = express.Router();

// Kizárólag Konyhás és Adminisztrátor férhet hozzá
router.use(authorizeRoles('konyhas', 'admin'));

router.get('/rendelesek', validateEtkezesiQuery, etkezesiRendelesController.getAll);
router.get('/napi-igenyek', validateEtkezesiQuery, etkezesiRendelesController.getDaily);
router.get('/szobak-szerint', validateEtkezesiQuery, etkezesiRendelesController.getByRoom);
router.get('/rendelesek/:id', etkezesiRendelesController.getById);
router.put('/rendelesek/:id/statusz', validateEtkezesiStatusz, etkezesiRendelesController.updateStatus);

module.exports = router;
