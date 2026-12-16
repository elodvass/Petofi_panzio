const etelService = require('../services/etelService');

async function getAll(req, res, next) {
    try {
        const etelek = await etelService.getAllMenuItems({ kategoria: req.query.kategoria });
        res.json(etelek);
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült lekérni az ételeket.';
        }
        next(error);
    }
}

async function getById(req, res, next) {
    try {
        const etel = await etelService.getMenuItemById(req.params.id);
        res.json(etel);
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült lekérni az ételt.';
        }
        next(error);
    }
}

async function create(req, res, next) {
    try {
        const etel = await etelService.createMenuItem(req.body);
        res.status(201).json({
            message: 'Az új étel sikeresen hozzáadva!',
            etel
        });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült hozzáadni az ételt.';
        }
        next(error);
    }
}

async function update(req, res, next) {
    try {
        const etel = await etelService.updateMenuItem(req.params.id, req.body);
        res.json({
            message: 'Az étel adatai sikeresen frissítve.',
            etel
        });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült módosítani az ételt.';
        }
        next(error);
    }
}

async function remove(req, res, next) {
    try {
        await etelService.deleteMenuItem(req.params.id);
        res.json({ message: 'Az étel sikeresen törölve.' });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült törölni az ételt.';
        }
        next(error);
    }
}

module.exports = {
    getAll,
    getById,
    create,
    update,
    remove
};
