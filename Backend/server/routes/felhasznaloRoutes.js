const express = require('express');
const felhasznaloController = require('../controllers/felhasznaloController');

const router = express.Router();

router.get('/', felhasznaloController.getAll);
router.get('/:id', felhasznaloController.getById);
router.patch('/:id/szerepkor', felhasznaloController.updateRole);
router.delete('/:id', felhasznaloController.remove);

module.exports = router;
