const foglalasService = require('../services/foglalasService');

async function getAll(req, res, next) {
    try {
        let { felhasznalo_id, statusz } = req.query;
        const isAdmin = req.user?.szerepkor === 'admin';

        if (req.user?.szerepkor === 'vendeg') {
            if (felhasznalo_id !== undefined && felhasznalo_id !== '' && Number(felhasznalo_id) !== req.user.id) {
                return res.status(403).json({
                    message: 'Vendégként csak a saját foglalásaidat kérdezheted le!'
                });
            }
            felhasznalo_id = req.user.id;
        }

        const foglalasok = await foglalasService.getBookings({ felhasznalo_id, statusz, isAdmin });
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
        const isAdmin = req.user?.szerepkor === 'admin';
        const foglalas = await foglalasService.getBookingById(req.params.id, { isAdmin });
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
        const isAdmin = req.user?.szerepkor === 'admin';
        if (req.user?.szerepkor === 'vendeg' && Number(req.body.felhasznalo_id) !== req.user.id) {
            return res.status(403).json({
                message: 'Vendégként csak a saját nevedben rögzíthetsz foglalást!'
            });
        }

        const foglalas = await foglalasService.createBooking(req.body, { isAdmin });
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
        const isAdmin = req.user?.szerepkor === 'admin';
        if (req.user?.szerepkor === 'vendeg') {
            const existing = await foglalasService.getBookingById(req.params.id, { isAdmin: false });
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

        const foglalas = await foglalasService.updateBookingStatus(req.params.id, req.body.statusz, { isAdmin });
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

async function notifyRoomState(req, res, next) {
    try {
        const result = await foglalasService.notifyRoomStateForBooking(
            req.params.id,
            req.body.allapot,
            req.user
        );
        const msg =
            result.allapot === 'takaritast_ker'
                ? `A(z) ${result.szobaszam}. szobához takarítási kérés rögzítve.`
                : `A(z) ${result.szobaszam}. szobából a kijelentkezés (vendeg_elment) rögzítve.`;
        return res.json({
            message: msg,
            ...result
        });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült rögzíteni a szobaállapot-jelzést.';
        }
        return next(error);
    }
}

async function remove(req, res, next) {
    try {
        await foglalasService.deleteBooking(req.params.id);
        return res.json({ message: 'A foglalás sikeresen törölve.' });
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült törölni a foglalást.';
        }
        return next(error);
    }
}

module.exports = {
    getAll,
    getById,
    create,
    updateStatus,
    notifyRoomState,
    remove
};
