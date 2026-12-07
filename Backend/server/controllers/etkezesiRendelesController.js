const etkezesiRendelesService = require('../services/etkezesiRendelesService');

async function getAll(req, res, next) {
    try {
        const { datum, statusz, szoba_id, kategoria, lemondott_is } = req.query;
        const rendelesek = await etkezesiRendelesService.getMealOrders({
            datum,
            statusz,
            szoba_id,
            kategoria,
            lemondott_is
        });
        res.json(rendelesek);
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült lekérni az étkezési rendeléseket.';
        }
        next(error);
    }
}

async function getDaily(req, res, next) {
    try {
        const result = await etkezesiRendelesService.getDailyMealOrders(req.query.datum);
        res.json(result);
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült lekérni az aznapi étkezési igényeket.';
        }
        next(error);
    }
}

async function getByRoom(req, res, next) {
    try {
        const result = await etkezesiRendelesService.getMealOrdersByRoom(req.query.datum);
        res.json(result);
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült lekérni a szobákhoz tartozó menüket.';
        }
        next(error);
    }
}

async function getById(req, res, next) {
    try {
        const rendeles = await etkezesiRendelesService.getMealOrderById(req.params.id);
        res.json(rendeles);
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült lekérni az étkezési rendelést.';
        }
        next(error);
    }
}

async function updateStatus(req, res, next) {
    try {
        const rendeles = await etkezesiRendelesService.updateMealOrderStatus(
            req.params.id,
            req.body?.statusz
        );
        res.json({
            message: 'Az étkezési rendelés állapota sikeresen frissítve.',
            rendeles
        });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült frissíteni az étkezési rendelés állapotát.';
        }
        next(error);
    }
}

module.exports = {
    getAll,
    getDaily,
    getByRoom,
    getById,
    updateStatus
};
