const express = require('express');
const etkezesiRendelesController = require('../controllers/etkezesiRendelesController');
const { authorizeRoles } = require('../middlewares/authorizeRoles');

const router = express.Router();

// Kizárólag Konyhás és Adminisztrátor férhet hozzá
router.use(authorizeRoles('konyhas', 'admin'));

router.get('/rendelesek', etkezesiRendelesController.getAll);
router.get('/napi-igenyek', etkezesiRendelesController.getDaily);
router.get('/szobak-szerint', etkezesiRendelesController.getByRoom);
router.get('/rendelesek/:id', etkezesiRendelesController.getById);
router.patch('/rendelesek/:id/statusz', etkezesiRendelesController.updateStatus);

module.exports = router;
