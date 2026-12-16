const ENGEDELYEZETT_ALLAPOTOK = [
    'szabad',
    'foglalt',
    'takaritast_ker',
    'vendeg_elment',
    'takaritas_alatt'
];

function isValidISODate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    const dt = new Date(Date.UTC(year, month - 1, day));
    return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
}

function parseFelszerelesIdList(rawList) {
    if (!Array.isArray(rawList)) {
        return { error: 'A felszereles_idk mezőnek egész számokból álló tömbnek kell lennie!' };
    }

    const parsed = [];
    for (const item of rawList) {
        const num = typeof item === 'number' ? item : typeof item === 'string' && /^\d+$/.test(item.trim()) ? Number(item.trim()) : NaN;
        if (!Number.isInteger(num) || num <= 0) {
            return {
                error: 'A szobafelszereléseket azonosító (ID) alapján kell megadni a felszereles_idk tömbben (pl. [1, 2, 4])!'
            };
        }
        parsed.push(num);
    }

    return { ids: [...new Set(parsed)] };
}

function validateSzobaQuery(req, res, next) {
    const { erkezes, tavozas, vendegek_szama } = req.query || {};

    if ((erkezes && !tavozas) || (!erkezes && tavozas)) {
        return res.status(400).json({
            message: 'A dátum szerinti kereséshez az érkezés és a távozás dátumát együtt kell megadni!'
        });
    }

    if (erkezes && tavozas) {
        const erk = String(erkezes).trim();
        const tav = String(tavozas).trim();
        if (!isValidISODate(erk) || !isValidISODate(tav)) {
            return res.status(400).json({
                message: 'Érvénytelen dátumformátum! Használj ÉÉÉÉ-HH-NN formátumot.'
            });
        }
        if (erk >= tav) {
            return res.status(400).json({
                message: 'A távozás dátumának későbbre kell esnie az érkezés dátumánál!'
            });
        }
    }

    if (vendegek_szama !== undefined && vendegek_szama !== '') {
        const guests = Number(vendegek_szama);
        if (!Number.isInteger(guests) || guests < 1) {
            return res.status(400).json({
                message: 'A vendégek számának legalább 1 fős pozitív egész számnak kell lennie!'
            });
        }
    }

    return next();
}

function validateCreateSzoba(req, res, next) {
    const { szobaszam, ferohely, ar_per_ej, leiras, allapot, felszereles_idk, felszerelesek } = req.body || {};

    if (felszerelesek !== undefined && felszereles_idk === undefined) {
        return res.status(400).json({
            message: 'A felszereléseket név helyett a felszerelés-listából választott ID-kkal (felszereles_idk: [1, 2, ...]) kell megadni!'
        });
    }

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

    if (felszereles_idk !== undefined) {
        const { ids, error } = parseFelszerelesIdList(felszereles_idk);
        if (error) {
            return res.status(400).json({ message: error });
        }
        req.body.felszereles_idk = ids;
    } else {
        req.body.felszereles_idk = [];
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

    if (felszerelesek !== undefined && felszereles_idk === undefined) {
        return res.status(400).json({
            message: 'A felszereléseket név helyett a felszerelés-listából választott ID-kkal (felszereles_idk: [1, 2, ...]) kell megadni!'
        });
    }

    if (
        szobaszam === undefined &&
        ferohely === undefined &&
        ar_per_ej === undefined &&
        leiras === undefined &&
        allapot === undefined &&
        felszereles_idk === undefined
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

    if (felszereles_idk !== undefined) {
        const { ids, error } = parseFelszerelesIdList(felszereles_idk);
        if (error) {
            return res.status(400).json({ message: error });
        }
        req.body.felszereles_idk = ids;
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
    validateSzobaQuery,
    validateCreateSzoba,
    validateUpdateSzoba,
    validateSzobaAllapot
};
