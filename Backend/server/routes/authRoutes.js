const express = require('express');
const authController = require('../controllers/authController');
const { validateRegister, validateLogin } = require('../middlewares/validateAuth');
const { authorizeRoles } = require('../middlewares/authorizeRoles');

const router = express.Router();

router.post('/register', validateRegister, authController.register);
router.post('/login', validateLogin, authController.login);
router.get('/me', authorizeRoles(), authController.me);
router.post('/logout', authorizeRoles(), authController.logout);

module.exports = router;
