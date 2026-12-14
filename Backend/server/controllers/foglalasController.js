const foglalasService = require('../services/foglalasService');

async function getAll(req, res, next) {
    try {
        let { felhasznalo_id } = req.query;

        if (req.user?.szerepkor === 'vendeg') {
            if (felhasznalo_id !== undefined && felhasznalo_id !== '' && Number(felhasznalo_id) !== req.user.id) {
                return res.status(403).json({
                    message: 'Vendégként csak a saját foglalásaidat kérdezheted le!'
                });
            }
            felhasznalo_id = req.user.id;
        }

        const foglalasok = await foglalasService.getBookings({ felhasznalo_id });
        return res.json(foglalasok);
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült lekérni a foglalásokat.';
        }
        return next(error);
    }
}

async function getById(req, res, next) {
    try {
        const foglalas = await foglalasService.getBookingById(req.params.id);
        if (req.user?.szerepkor === 'vendeg' && foglalas.felhasznalo_id !== req.user.id) {
            return res.status(403).json({
                message: 'Vendégként csak a saját foglalásodat tekintheted meg!'
            });
        }
        return res.json(foglalas);
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült lekérni a foglalást.';
        }
        return next(error);
    }
}

async function create(req, res, next) {
    try {
        if (req.user?.szerepkor === 'vendeg' && Number(req.body.felhasznalo_id) !== req.user.id) {
            return res.status(403).json({
                message: 'Vendégként csak a saját nevedben rögzíthetsz foglalást!'
            });
        }

        const foglalas = await foglalasService.createBooking(req.body);
        return res.status(201).json({
            message: 'Sikeres szobafoglalás!',
            foglalas
        });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült rögzíteni a foglalást.';
        }
        return next(error);
    }
}

async function updateStatus(req, res, next) {
    try {
        if (req.user?.szerepkor === 'vendeg') {
            const existing = await foglalasService.getBookingById(req.params.id);
            if (existing.felhasznalo_id !== req.user.id) {
                return res.status(403).json({
                    message: 'Vendégként csak a saját foglalásodat mondhatod le!'
                });
            }
            if (req.body.statusz !== 'lemondva') {
                return res.status(403).json({
                    message: 'Vendégként kizárólag a foglalás lemondása (lemondva) engedélyezett!'
                });
            }
        }

        const foglalas = await foglalasService.updateBookingStatus(req.params.id, req.body.statusz);
        return res.json({
            message: 'A foglalás státusza frissítve.',
            foglalas
        });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült frissíteni a foglalás státuszát.';
        }
        return next(error);
    }
}

async function remove(req, res, next) {
    try {
        await foglalasService.deleteBooking(req.params.id);
        res.json({ message: 'A foglalás sikeresen törölve.' });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült törölni a foglalást.';
        }
        next(error);
    }
}

module.exports = {
    getAll,
    getById,
    create,
    updateStatus,
    remove
};
