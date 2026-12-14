const etelService = require('../services/etelService');

async function getAll(req, res, next) {
    try {
        const etelek = await etelService.getAllMenuItems();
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
            message: 'Az új étel sikeresen hozzáadva az étlaphoz!',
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
        res.json({ message: 'Az étel sikeresen törölve az étlapról.' });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült törölni az ételt.';
        }
        next(error);
    }
}

async function getDailyMenu(req, res, next) {
    try {
        const { datum, erkezes, tavozas } = req.query;

        if ((erkezes && !tavozas) || (!erkezes && tavozas)) {
            return res.status(400).json({
                message: 'Az időszaki napi menü lekérdezéséhez az erkezes és tavozas dátumot együtt add meg!'
            });
        }

        if (erkezes && tavozas) {
            const napok = await etelService.getDailyMenusForRange(erkezes, tavozas);
            return res.json({
                erkezes,
                tavozas,
                max_adag_kategoriankent: etelService.MAX_ADAG_KATEGORIANKENT,
                napok
            });
        }

        const napiMenu = await etelService.getDailyMenu(datum);
        return res.json(napiMenu);
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült lekérni a napi menüt.';
        }
        next(error);
    }
}

async function setDailyMenu(req, res, next) {
    try {
        const napiMenu = await etelService.setDailyMenu(req.body);
        res.json({
            message: 'A napi menü sikeresen beállítva!',
            napi_menu: napiMenu
        });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült beállítani a napi menüt.';
        }
        next(error);
    }
}

async function deleteDailyMenu(req, res, next) {
    try {
        const datum = req.query.datum || req.body?.datum;
        const result = await etelService.resetDailyMenu(datum);
        res.json({
            message: 'A napi menü egyedi beosztása törölve.',
            ...result
        });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült törölni a napi menüt.';
        }
        next(error);
    }
}

module.exports = {
    getAll,
    getById,
    create,
    update,
    remove,
    getDailyMenu,
    setDailyMenu,
    deleteDailyMenu
};
