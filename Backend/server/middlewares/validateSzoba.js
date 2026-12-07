const ENGEDELYEZETT_ALLAPOTOK = ['szabad', 'foglalt', 'takaritas_alatt'];

function validateCreateSzoba(req, res, next) {
    const { szobaszam, ferohely, ar_per_ej, leiras, allapot, felszereles_idk, felszerelesek } = req.body || {};

    if (!szobaszam || ferohely === undefined || ar_per_ej === undefined || !leiras) {
        return res.status(400).json({
            message: 'A szoba létrehozásához a szobaszám, férőhely, ár/éj és leírás megadása kötelező!'
        });
    }

    const trimmedNumber = String(szobaszam).trim();
    const trimmedDesc = String(leiras).trim();
    const parsedCapacity = Number(ferohely);
    const parsedPrice = Number(ar_per_ej);

    if (!trimmedNumber || !trimmedDesc) {
        return res.status(400).json({
            message: 'A szobaszám és a leírás nem lehet üres!'
        });
    }

    if (!Number.isInteger(parsedCapacity) || parsedCapacity < 1) {
        return res.status(400).json({
            message: 'A férőhelynek legalább 1 fős pozitív egész számnak kell lennie!'
        });
    }

    if (!Number.isInteger(parsedPrice) || parsedPrice < 0) {
        return res.status(400).json({
            message: 'Az ár/éj értékének nemnegatív egész számnak kell lennie!'
        });
    }

    if (allapot !== undefined && !ENGEDELYEZETT_ALLAPOTOK.includes(String(allapot))) {
        return res.status(400).json({
            message: `Érvénytelen szobaállapot! Megengedett értékek: ${ENGEDELYEZETT_ALLAPOTOK.join(', ')}.`
        });
    }

    if (felszereles_idk !== undefined && !Array.isArray(felszereles_idk)) {
        return res.status(400).json({
            message: 'A felszereles_idk mezőnek tömbnek kell lennie!'
        });
    }

    if (felszerelesek !== undefined && !Array.isArray(felszerelesek)) {
        return res.status(400).json({
            message: 'A felszerelesek mezőnek tömbnek kell lennie!'
        });
    }

    req.body.szobaszam = trimmedNumber;
    req.body.leiras = trimmedDesc;
    req.body.ferohely = parsedCapacity;
    req.body.ar_per_ej = parsedPrice;
    if (allapot !== undefined) {
        req.body.allapot = String(allapot);
    }

    return next();
}

function validateUpdateSzoba(req, res, next) {
    const { szobaszam, ferohely, ar_per_ej, leiras, allapot, felszereles_idk, felszerelesek } = req.body || {};

    if (
        szobaszam === undefined &&
        ferohely === undefined &&
        ar_per_ej === undefined &&
        leiras === undefined &&
        allapot === undefined &&
        felszereles_idk === undefined &&
        felszerelesek === undefined
    ) {
        return res.status(400).json({
            message: 'A módosításhoz legalább egy módosítandó mezőt meg kell adni!'
        });
    }

    if (szobaszam !== undefined) {
        const trimmedNumber = String(szobaszam).trim();
        if (!trimmedNumber) {
            return res.status(400).json({ message: 'A szobaszám nem lehet üres!' });
        }
        req.body.szobaszam = trimmedNumber;
    }

    if (leiras !== undefined) {
        const trimmedDesc = String(leiras).trim();
        if (!trimmedDesc) {
            return res.status(400).json({ message: 'A leírás nem lehet üres!' });
        }
        req.body.leiras = trimmedDesc;
    }

    if (ferohely !== undefined) {
        const parsedCapacity = Number(ferohely);
        if (!Number.isInteger(parsedCapacity) || parsedCapacity < 1) {
            return res.status(400).json({
                message: 'A férőhelynek legalább 1 fős pozitív egész számnak kell lennie!'
            });
        }
        req.body.ferohely = parsedCapacity;
    }

    if (ar_per_ej !== undefined) {
        const parsedPrice = Number(ar_per_ej);
        if (!Number.isInteger(parsedPrice) || parsedPrice < 0) {
            return res.status(400).json({
                message: 'Az ár/éj értékének nemnegatív egész számnak kell lennie!'
            });
        }
        req.body.ar_per_ej = parsedPrice;
    }

    if (allapot !== undefined) {
        if (!ENGEDELYEZETT_ALLAPOTOK.includes(String(allapot))) {
            return res.status(400).json({
                message: `Érvénytelen szobaállapot! Megengedett értékek: ${ENGEDELYEZETT_ALLAPOTOK.join(', ')}.`
            });
        }
        req.body.allapot = String(allapot);
    }

    if (felszereles_idk !== undefined && !Array.isArray(felszereles_idk)) {
        return res.status(400).json({
            message: 'A felszereles_idk mezőnek tömbnek kell lennie!'
        });
    }

    if (felszerelesek !== undefined && !Array.isArray(felszerelesek)) {
        return res.status(400).json({
            message: 'A felszerelesek mezőnek tömbnek kell lennie!'
        });
    }

    return next();
}

function validateSzobaAllapot(req, res, next) {
    const { allapot } = req.body || {};
    if (!allapot || !ENGEDELYEZETT_ALLAPOTOK.includes(String(allapot))) {
        return res.status(400).json({
            message: `Érvénytelen szobaállapot! Megengedett értékek: ${ENGEDELYEZETT_ALLAPOTOK.join(', ')}.`
        });
    }

    req.body.allapot = String(allapot);
    return next();
}

module.exports = {
    ENGEDELYEZETT_ALLAPOTOK,
    validateCreateSzoba,
    validateUpdateSzoba,
    validateSzobaAllapot
};
