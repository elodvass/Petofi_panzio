const express = require('express');
const etkezesiRendelesController = require('../controllers/etkezesiRendelesController');
const { authorizeRoles } = require('../middlewares/authorizeRoles');

const router = express.Router();

// Kizárólag Konyhás és Adminisztrátor férhet hozzá
router.use(authorizeRoles('konyhas', 'admin'));

router.get('/', etkezesiRendelesController.getAll);
router.get('/napi', etkezesiRendelesController.getDaily);
router.get('/szobak-szerint', etkezesiRendelesController.getByRoom);
router.get('/:id', etkezesiRendelesController.getById);
router.patch('/:id/statusz', etkezesiRendelesController.updateStatus);

module.exports = router;
