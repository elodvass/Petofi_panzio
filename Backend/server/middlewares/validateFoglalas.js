const ENGEDELYEZETT_STATUSZOK = ['fuggoben', 'megerositve', 'lemondva'];
const VENDEG_SZOBA_JELZESEK = ['takaritast_ker', 'vendeg_elment'];

function isValidISODate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    const dt = new Date(Date.UTC(year, month - 1, day));
    return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
}

function validateCreateFoglalas(req, res, next) {
    const {
        felhasznalo_id,
        szoba_id,
        erkezes_datum,
        tavozas_datum,
        vendegek_szama,
        etkezesek
    } = req.body || {};

    const targetUserId = felhasznalo_id !== undefined ? Number(felhasznalo_id) : req.user?.id;
    const parsedRoomId = Number(szoba_id);
    const parsedGuests = Number(vendegek_szama);

    if (
        !Number.isInteger(targetUserId) ||
        targetUserId <= 0 ||
        !Number.isInteger(parsedRoomId) ||
        parsedRoomId <= 0 ||
        !erkezes_datum ||
        !tavozas_datum ||
        !Number.isInteger(parsedGuests) ||
        parsedGuests <= 0
    ) {
        return res.status(400).json({
            message: 'A foglaláshoz a szoba, az érkezés és távozás pontos dátuma, valamint a vendégek száma kötelező!'
        });
    }

    const erk = String(erkezes_datum).trim();
    const tav = String(tavozas_datum).trim();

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

    if (etkezesek !== undefined && !Array.isArray(etkezesek)) {
        return res.status(400).json({
            message: 'Az étkezések mezőnek listának (tömbnek) kell lennie!'
        });
    }

    const normalizedMeals = [];
    if (Array.isArray(etkezesek)) {
        for (const item of etkezesek) {
            if (!item || typeof item !== 'object' || !item.datum || item.etel_id === undefined || item.adag === undefined) {
                return res.status(400).json({
                    message: 'Minden étkezési tételnél kötelező a datum, etel_id és adag mező!'
                });
            }
            const mealDate = String(item.datum).trim();
            const mealId = Number(item.etel_id);
            const qty = Number(item.adag);

            if (!isValidISODate(mealDate)) {
                return res.status(400).json({
                    message: `Érvénytelen étkezési dátum formátum: ${mealDate}`
                });
            }
            if (!Number.isInteger(mealId) || mealId <= 0 || !Number.isInteger(qty) || qty < 1 || qty > 10) {
                return res.status(400).json({
                    message: 'Minden étkezési tételnél érvényes etel_id és 1–10 közötti adag szükséges!'
                });
            }

            normalizedMeals.push({
                datum: mealDate,
                etel_id: mealId,
                adag: qty,
                megjegyzes:
                    item.megjegyzes !== undefined && item.megjegyzes !== null && String(item.megjegyzes).trim()
                        ? String(item.megjegyzes).trim().slice(0, 255)
                        : null
            });
        }
    }

    req.body.felhasznalo_id = targetUserId;
    req.body.szoba_id = parsedRoomId;
    req.body.erkezes_datum = erk;
    req.body.tavozas_datum = tav;
    req.body.vendegek_szama = parsedGuests;
    req.body.etkezesek = normalizedMeals;

    return next();
}

function validateFoglalasStatusz(req, res, next) {
    const { statusz } = req.body || {};
    if (!statusz || !ENGEDELYEZETT_STATUSZOK.includes(String(statusz))) {
        return res.status(400).json({
            message: `Érvénytelen foglalás-státusz! Megengedett értékek: ${ENGEDELYEZETT_STATUSZOK.join(', ')}.`
        });
    }

    req.body.statusz = String(statusz);
    return next();
}

function validateVendegSzobaJelzes(req, res, next) {
    const { allapot } = req.body || {};
    if (!allapot || !VENDEG_SZOBA_JELZESEK.includes(String(allapot))) {
        return res.status(400).json({
            message: `Vendégként csak "${VENDEG_SZOBA_JELZESEK.join('" vagy "')}" szobaállapot-jelzés adható meg!`
        });
    }

    req.body.allapot = String(allapot);
    return next();
}

module.exports = {
    ENGEDELYEZETT_STATUSZOK,
    VENDEG_SZOBA_JELZESEK,
    validateCreateFoglalas,
    validateFoglalasStatusz,
    validateVendegSzobaJelzes
};
