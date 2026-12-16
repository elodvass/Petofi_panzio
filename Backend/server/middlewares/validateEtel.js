const ENGEDELYEZETT_KATEGORIAK = ['reggeli', 'ebed', 'vacsora'];

function validateEtelQuery(req, res, next) {
    const { kategoria } = req.query || {};
    if (kategoria !== undefined && kategoria !== '') {
        const normalized = String(kategoria).trim();
        if (!ENGEDELYEZETT_KATEGORIAK.includes(normalized)) {
            return res.status(400).json({
                message: `Érvénytelen ételkategória! Megengedett értékek: ${ENGEDELYEZETT_KATEGORIAK.join(', ')}.`
            });
        }
    }
    return next();
}

function validateCreateEtel(req, res, next) {
    const { nev, kategoria, leiras, ar } = req.body || {};

    if (!nev || !kategoria || ar === undefined) {
        return res.status(400).json({
            message: 'Az étel létrehozásához a név, kategória (reggeli / ebed / vacsora) és ár megadása kötelező!'
        });
    }

    const trimmedName = String(nev).trim();
    const normalizedCategory = String(kategoria).trim();
    const trimmedDesc = leiras !== undefined && String(leiras).trim() ? String(leiras).trim() : trimmedName;
    const parsedPrice = Number(ar);

    if (trimmedName.length < 2) {
        return res.status(400).json({ message: 'Az étel nevének legalább 2 karakternek kell lennie!' });
    }

    if (!ENGEDELYEZETT_KATEGORIAK.includes(normalizedCategory)) {
        return res.status(400).json({
            message: `Érvénytelen kategória! Csak reggeli, ebed vagy vacsora adható meg.`
        });
    }

    if (!Number.isInteger(parsedPrice) || parsedPrice < 0) {
        return res.status(400).json({ message: 'Az árnak nemnegatív egész számnak kell lennie!' });
    }

    req.body.nev = trimmedName;
    req.body.kategoria = normalizedCategory;
    req.body.leiras = trimmedDesc;
    req.body.ar = parsedPrice;

    return next();
}

function validateUpdateEtel(req, res, next) {
    const { nev, kategoria, leiras, ar } = req.body || {};

    if (nev === undefined && kategoria === undefined && leiras === undefined && ar === undefined) {
        return res.status(400).json({
            message: 'A módosításhoz legalább egy mezőt (nev, kategoria, leiras, ar) meg kell adni!'
        });
    }

    if (nev !== undefined) {
        const trimmedName = String(nev).trim();
        if (trimmedName.length < 2) {
            return res.status(400).json({ message: 'Az étel nevének legalább 2 karakternek kell lennie!' });
        }
        req.body.nev = trimmedName;
    }

    if (leiras !== undefined) {
        const trimmedDesc = String(leiras).trim();
        if (!trimmedDesc) {
            return res.status(400).json({ message: 'Az étel leírása nem lehet üres!' });
        }
        req.body.leiras = trimmedDesc;
    }

    if (kategoria !== undefined) {
        const normalizedCategory = String(kategoria).trim();
        if (!ENGEDELYEZETT_KATEGORIAK.includes(normalizedCategory)) {
            return res.status(400).json({
                message: 'Érvénytelen kategória! Csak reggeli, ebed vagy vacsora adható meg.'
            });
        }
        req.body.kategoria = normalizedCategory;
    }

    if (ar !== undefined) {
        const parsedPrice = Number(ar);
        if (!Number.isInteger(parsedPrice) || parsedPrice < 0) {
            return res.status(400).json({ message: 'Az árnak nemnegatív egész számnak kell lennie!' });
        }
        req.body.ar = parsedPrice;
    }

    return next();
}

module.exports = {
    ENGEDELYEZETT_KATEGORIAK,
    validateEtelQuery,
    validateCreateEtel,
    validateUpdateEtel
};
