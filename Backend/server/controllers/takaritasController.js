const takaritasService = require('../services/takaritasService');

async function getRoomsOverview(req, res, next) {
    try {
        const { datum, allapot } = req.query;
        const result = await takaritasService.getCleaningOverview({ datum, allapot });
        res.json(result);
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült lekérni a szobák takarítási állapotát.';
        }
        next(error);
    }
}

async function getNeedsCleaning(req, res, next) {
    try {
        const { datum } = req.query;
        const result = await takaritasService.getRoomsNeedingCleaning({ datum });
        res.json(result);
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült lekérni a takarítandó szobákat.';
        }
        next(error);
    }
}

async function startCleaning(req, res, next) {
    try {
        const szoba = await takaritasService.startCleaning(req.params.id);
        res.json({
            message: 'A szoba takarítása elkezdődött (takaritas_alatt).',
            szoba
        });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült elindítani a szoba takarítását.';
        }
        next(error);
    }
}

async function finishCleaning(req, res, next) {
    try {
        const szoba = await takaritasService.finishCleaning(req.params.id);
        res.json({
            message: 'A szoba takarítása befejeződött, a szoba újra szabad!',
            szoba
        });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült befejezni a szoba takarítását.';
        }
        next(error);
    }
}

async function updateRoomStatus(req, res, next) {
    try {
        const szoba = await takaritasService.setCleaningStatus(req.params.id, req.body.allapot);
        res.json({
            message: 'A szoba takarítási állapota sikeresen frissítve.',
            szoba
        });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült frissíteni a szoba takarítási állapotát.';
        }
        next(error);
    }
}

module.exports = {
    getRoomsOverview,
    getNeedsCleaning,
    startCleaning,
    finishCleaning,
    updateRoomStatus
};
