const felhasznaloService = require('../services/felhasznaloService');

async function getAll(req, res, next) {
    try {
        const felhasznalok = await felhasznaloService.getAllUsers();
        res.json(felhasznalok);
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült lekérni a felhasználókat.';
        }
        next(error);
    }
}

async function getById(req, res, next) {
    try {
        const felhasznalo = await felhasznaloService.getUserById(req.params.id);
        res.json(felhasznalo);
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült lekérni a felhasználót.';
        }
        next(error);
    }
}

async function updateRole(req, res, next) {
    try {
        const felhasznalo = await felhasznaloService.updateUserRole(req.params.id, req.body?.szerepkor);
        res.json({
            message: 'A felhasználó szerepköre sikeresen frissítve.',
            felhasznalo
        });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült frissíteni a felhasználó szerepkörét.';
        }
        next(error);
    }
}

async function remove(req, res, next) {
    try {
        await felhasznaloService.deleteUser(req.params.id);
        res.json({ message: 'A felhasználó sikeresen törölve.' });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült törölni a felhasználót.';
        }
        next(error);
    }
}

module.exports = {
    getAll,
    getById,
    updateRole,
    remove
};
