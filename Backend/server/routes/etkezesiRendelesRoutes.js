const express = require('express');
const etkezesiRendelesController = require('../controllers/etkezesiRendelesController');

const router = express.Router();

router.get('/', etkezesiRendelesController.getAll);
router.get('/napi', etkezesiRendelesController.getDaily);
router.get('/szobak-szerint', etkezesiRendelesController.getByRoom);
router.get('/:id', etkezesiRendelesController.getById);
router.patch('/:id/statusz', etkezesiRendelesController.updateStatus);

module.exports = router;
