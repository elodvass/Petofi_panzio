const szobaService = require('../services/szobaService');

async function getAll(req, res, next) {
    try {
        const { erkezes, tavozas, csak_szabad, allapot } = req.query;
        const szobak = await szobaService.getAllRooms({ erkezes, tavozas, csak_szabad, allapot });
        res.json(szobak);
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült lekérni a szobákat.';
        }
        next(error);
    }
}

async function getById(req, res, next) {
    try {
        const szoba = await szobaService.getRoomById(req.params.id);
        res.json(szoba);
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült lekérni a szobát.';
        }
        next(error);
    }
}

async function create(req, res, next) {
    try {
        const szoba = await szobaService.createRoom(req.body);
        res.status(201).json({
            message: 'Az új szoba sikeresen hozzáadva!',
            szoba
        });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült létrehozni a szobát.';
        }
        next(error);
    }
}

async function update(req, res, next) {
    try {
        const szoba = await szobaService.updateRoom(req.params.id, req.body);
        res.json({
            message: 'A szoba adatai sikeresen frissítve.',
            szoba
        });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült módosítani a szobát.';
        }
        next(error);
    }
}

async function updateStatus(req, res, next) {
    try {
        const szoba = await szobaService.updateRoomStatus(req.params.id, req.body.allapot);
        res.json({
            message: 'A szoba állapota sikeresen frissítve.',
            szoba
        });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült frissíteni a szoba állapotát.';
        }
        next(error);
    }
}

async function remove(req, res, next) {
    try {
        await szobaService.deleteRoom(req.params.id);
        res.json({ message: 'A szoba sikeresen törölve.' });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült törölni a szobát.';
        }
        next(error);
    }
}

module.exports = {
    getAll,
    getById,
    create,
    update,
    updateStatus,
    remove
};
