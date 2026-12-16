const authService = require('../services/authService');

async function register(req, res, next) {
    try {
        const { user, token } = await authService.registerGuest(req.body);
        res.status(201).json({
            message: 'Sikeres regisztráció!',
            token,
            user
        });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Hiba történt a regisztráció során.';
        }
        next(error);
    }
}

async function login(req, res, next) {
    try {
        const { user, token } = await authService.loginUser(req.body);
        res.json({
            message: 'Sikeres bejelentkezés!',
            token,
            user
        });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Hiba történt a bejelentkezés során.';
        }
        next(error);
    }
}

async function me(req, res) {
    res.json({
        user: {
            id: req.user.id,
            nev: req.user.nev,
            email: req.user.email,
            szerepkor: req.user.szerepkor
        }
    });
}

async function logout(req, res, next) {
    try {
        await authService.logoutUser(req.user.id);
        res.json({
            message: 'Sikeres kijelentkezés, a bejelentkezési token törölve az adatbázisból.'
        });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Hiba történt a kijelentkezés során.';
        }
        next(error);
    }
}

module.exports = {
    register,
    login,
    me,
    logout
};
