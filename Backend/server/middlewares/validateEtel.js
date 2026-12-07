const ENGEDELYEZETT_KATEGORIAK = ['reggeli', 'ebed', 'vacsora'];
const ENGEDELYEZETT_OPCIOK = ['fix', 'A', 'B'];

function checkKategoriaOpcioPair(kategoria, opcio) {
    if ((kategoria === 'reggeli' || kategoria === 'vacsora') && opcio !== 'fix') {
        return 'Reggeli és vacsora esetén az opció csak "fix" lehet!';
    }
    if (kategoria === 'ebed' && !['A', 'B'].includes(opcio)) {
        return 'Ebéd esetén az opció csak "A" vagy "B" lehet!';
    }
    return null;
}

function validateCreateEtel(req, res, next) {
    const { nev, kategoria, opcio, leiras, ar } = req.body || {};

    if (!nev || !kategoria || !leiras || ar === undefined) {
        return res.status(400).json({
            message: 'Az étel létrehozásához a név, kategória, leírás és ár megadása kötelező!'
        });
    }

    const trimmedName = String(nev).trim();
    const trimmedDesc = String(leiras).trim();
    const normalizedCategory = String(kategoria).trim();
    const normalizedOption =
        opcio !== undefined
            ? String(opcio).trim()
            : normalizedCategory === 'ebed'
              ? ''
              : 'fix';
    const parsedPrice = Number(ar);

    if (!trimmedName || !trimmedDesc) {
        return res.status(400).json({ message: 'Az étel neve és leírása nem lehet üres!' });
    }

    if (!ENGEDELYEZETT_KATEGORIAK.includes(normalizedCategory)) {
        return res.status(400).json({
            message: `Érvénytelen kategória! Megengedett értékek: ${ENGEDELYEZETT_KATEGORIAK.join(', ')}.`
        });
    }

    if (!ENGEDELYEZETT_OPCIOK.includes(normalizedOption)) {
        return res.status(400).json({
            message: `Érvénytelen opció! Megengedett értékek: ${ENGEDELYEZETT_OPCIOK.join(', ')}.`
        });
    }

    const pairError = checkKategoriaOpcioPair(normalizedCategory, normalizedOption);
    if (pairError) {
        return res.status(400).json({ message: pairError });
    }

    if (!Number.isInteger(parsedPrice) || parsedPrice < 0) {
        return res.status(400).json({ message: 'Az árnak nemnegatív egész számnak kell lennie!' });
    }

    req.body.nev = trimmedName;
    req.body.leiras = trimmedDesc;
    req.body.kategoria = normalizedCategory;
    req.body.opcio = normalizedOption;
    req.body.ar = parsedPrice;

    return next();
}

function validateUpdateEtel(req, res, next) {
    const { nev, kategoria, opcio, leiras, ar } = req.body || {};

    if (
        nev === undefined &&
        kategoria === undefined &&
        opcio === undefined &&
        leiras === undefined &&
        ar === undefined
    ) {
        return res.status(400).json({
            message: 'A módosításhoz legalább egy módosítandó mezőt meg kell adni!'
        });
    }

    if (nev !== undefined) {
        const trimmedName = String(nev).trim();
        if (!trimmedName) {
            return res.status(400).json({ message: 'Az étel neve nem lehet üres!' });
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
                message: `Érvénytelen kategória! Megengedett értékek: ${ENGEDELYEZETT_KATEGORIAK.join(', ')}.`
            });
        }
        req.body.kategoria = normalizedCategory;
    }

    if (opcio !== undefined) {
        const normalizedOption = String(opcio).trim();
        if (!ENGEDELYEZETT_OPCIOK.includes(normalizedOption)) {
            return res.status(400).json({
                message: `Érvénytelen opció! Megengedett értékek: ${ENGEDELYEZETT_OPCIOK.join(', ')}.`
            });
        }
        req.body.opcio = normalizedOption;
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

function validateSetNapiMenu(req, res, next) {
    const {
        datum,
        reggeli_etel_id,
        ebed_a_etel_id,
        ebed_b_etel_id,
        vacsora_etel_id,
        tetelek
    } = req.body || {};

    if (!datum || typeof datum !== 'string' || !datum.trim()) {
        return res.status(400).json({
            message: 'A napi menü beállításához a dátum (ÉÉÉÉ-HH-NN) megadása kötelező!'
        });
    }

    const hasDirectSlots =
        reggeli_etel_id !== undefined ||
        ebed_a_etel_id !== undefined ||
        ebed_b_etel_id !== undefined ||
        vacsora_etel_id !== undefined;

    const hasTetelek = Array.isArray(tetelek) && tetelek.length > 0;

    if (tetelek !== undefined && !Array.isArray(tetelek)) {
        return res.status(400).json({
            message: 'A tetelek mezőnek tömbnek kell lennie!'
        });
    }

    if (!hasDirectSlots && !hasTetelek) {
        return res.status(400).json({
            message:
                'Legalább egy menüelem megadása kötelező (reggeli_etel_id, ebed_a_etel_id, ebed_b_etel_id, vacsora_etel_id vagy tetelek)!'
        });
    }

    req.body.datum = datum.trim();
    return next();
}

module.exports = {
    ENGEDELYEZETT_KATEGORIAK,
    ENGEDELYEZETT_OPCIOK,
    checkKategoriaOpcioPair,
    validateCreateEtel,
    validateUpdateEtel,
    validateSetNapiMenu
};
