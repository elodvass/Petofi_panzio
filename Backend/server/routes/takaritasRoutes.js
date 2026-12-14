const express = require('express');
const takaritasController = require('../controllers/takaritasController');
const { authorizeRoles } = require('../middlewares/authorizeRoles');
const { validateSzobaAllapot } = require('../middlewares/validateSzoba');

const router = express.Router();

// Kizárólag Takarító és Adminisztrátor férhet hozzá
router.use(authorizeRoles('takarito', 'admin'));

router.get('/szobak', takaritasController.getRoomsOverview);
router.get('/takaritando', takaritasController.getNeedsCleaning);
router.patch('/szobak/:id/kezdes', takaritasController.startCleaning);
router.patch('/szobak/:id/kesz', takaritasController.finishCleaning);
router.patch('/szobak/:id/allapot', validateSzobaAllapot, takaritasController.updateRoomStatus);

module.exports = router;
