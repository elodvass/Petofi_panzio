const takaritasService = require('../services/takaritasService');

async function getRoomsOverview(req, res, next) {
    try {
        const { allapot } = req.query;
        const result = await takaritasService.getCleaningOverview({ allapot });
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
        const result = await takaritasService.getRoomsNeedingCleaning();
        res.json(result);
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült lekérni a takarítandó szobákat.';
        }
        next(error);
    }
}

async function updateRoomStatus(req, res, next) {
    try {
        const szoba = await takaritasService.updateCleaningStatus(req.params.id, req.body.allapot);
        res.json({
            message: `A(z) ${szoba.szobaszam}. szoba új állapota: ${szoba.allapot}.`,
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
    updateRoomStatus
};
