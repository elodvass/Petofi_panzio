const ENGEDELYEZETT_RENDELES_STATUSZOK = ['leadva', 'keszuloben', 'elkeszult', 'kiadva'];
const ENGEDELYEZETT_NAPSZAKOK = ['reggeli', 'ebed', 'vacsora'];

function isValidISODate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    const dt = new Date(Date.UTC(year, month - 1, day));
    return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
}

function validateEtkezesiQuery(req, res, next) {
    const { datum, napszak, statusz, szoba_id } = req.query || {};

    if (datum !== undefined && datum !== '' && !isValidISODate(String(datum).trim())) {
        return res.status(400).json({
            message: 'Érvénytelen dátumformátum! Használj ÉÉÉÉ-HH-NN formátumot.'
        });
    }

    if (napszak !== undefined && napszak !== '' && !ENGEDELYEZETT_NAPSZAKOK.includes(String(napszak).trim())) {
        return res.status(400).json({
            message: `Érvénytelen napszak szűrő! Megengedett értékek: ${ENGEDELYEZETT_NAPSZAKOK.join(', ')}.`
        });
    }

    if (statusz !== undefined && statusz !== '' && !ENGEDELYEZETT_RENDELES_STATUSZOK.includes(String(statusz).trim())) {
        return res.status(400).json({
            message: `Érvénytelen ételrendelés-állapot! Megengedett értékek: ${ENGEDELYEZETT_RENDELES_STATUSZOK.join(', ')}.`
        });
    }

    if (szoba_id !== undefined && szoba_id !== '') {
        const parsedRoom = Number(szoba_id);
        if (!Number.isInteger(parsedRoom) || parsedRoom <= 0) {
            return res.status(400).json({
                message: 'Érvénytelen szoba_id paraméter!'
            });
        }
    }

    return next();
}

function validateEtkezesiStatusz(req, res, next) {
    const { statusz } = req.body || {};
    if (!statusz || !ENGEDELYEZETT_RENDELES_STATUSZOK.includes(String(statusz))) {
        return res.status(400).json({
            message: `Érvénytelen ételrendelés-állapot! Megengedett értékek: ${ENGEDELYEZETT_RENDELES_STATUSZOK.join(', ')}.`
        });
    }

    req.body.statusz = String(statusz);
    return next();
}

module.exports = {
    ENGEDELYEZETT_RENDELES_STATUSZOK,
    ENGEDELYEZETT_NAPSZAKOK,
    validateEtkezesiQuery,
    validateEtkezesiStatusz
};
