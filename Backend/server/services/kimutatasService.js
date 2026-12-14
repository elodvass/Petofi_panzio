const { Op } = require('sequelize');
const {
    Felhasznalo,
    Szoba,
    Foglalas,
    EtkezesiRendeles,
    Etel
} = require('../models');

function createServiceError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function isValidISODate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    const dt = new Date(Date.UTC(year, month - 1, day));
    return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
}

function calculateNights(erkezes, tavozas) {
    const [sy, sm, sd] = erkezes.split('-').map(Number);
    const [ey, em, ed] = tavozas.split('-').map(Number);
    const startUtc = Date.UTC(sy, sm - 1, sd);
    const endUtc = Date.UTC(ey, em - 1, ed);
    return Math.max(0, Math.round((endUtc - startUtc) / (24 * 60 * 60 * 1000)));
}

async function getReports({ mettol, meddig } = {}) {
    if (mettol !== undefined && mettol !== '' && !isValidISODate(String(mettol))) {
        throw createServiceError('Érvénytelen mettol dátumformátum! Használj ÉÉÉÉ-HH-NN formátumot.', 400);
    }
    if (meddig !== undefined && meddig !== '' && !isValidISODate(String(meddig))) {
        throw createServiceError('Érvénytelen meddig dátumformátum! Használj ÉÉÉÉ-HH-NN formátumot.', 400);
    }
    if (mettol && meddig && String(mettol) > String(meddig)) {
        throw createServiceError('A záró dátum (meddig) nem lehet korábbi a kezdő dátumnál (mettol)!', 400);
    }

    const bookingWhere = {};
    if (mettol && meddig) {
        bookingWhere.erkezes_datum = { [Op.lte]: String(meddig) };
        bookingWhere.tavozas_datum = { [Op.gte]: String(mettol) };
    } else if (mettol) {
        bookingWhere.tavozas_datum = { [Op.gte]: String(mettol) };
    } else if (meddig) {
        bookingWhere.erkezes_datum = { [Op.lte]: String(meddig) };
    }

    const [users, rooms, bookings] = await Promise.all([
        Felhasznalo.findAll({ attributes: ['id', 'szerepkor'] }),
        Szoba.findAll({ order: [['szobaszam', 'ASC']] }),
        Foglalas.findAll({
            where: bookingWhere,
            include: [
                { model: Szoba, as: 'szoba' },
                {
                    model: EtkezesiRendeles,
                    as: 'etkezesiRendelesek',
                    include: [{ model: Etel, as: 'etel' }]
                }
            ]
        })
    ]);

    const felhasznalokSzerepkorSzerint = { vendeg: 0, konyhas: 0, takarito: 0, admin: 0 };
    for (const u of users) {
        if (felhasznalokSzerepkorSzerint[u.szerepkor] !== undefined) {
            felhasznalokSzerepkorSzerint[u.szerepkor] += 1;
        }
    }

    const szobakAllapotSzerint = { szabad: 0, foglalt: 0, takaritas_alatt: 0 };
    const szobaStatMap = new Map();
    for (const r of rooms) {
        if (szobakAllapotSzerint[r.allapot] !== undefined) {
            szobakAllapotSzerint[r.allapot] += 1;
        }
        szobaStatMap.set(r.id, {
            szoba_id: r.id,
            szobaszam: r.szobaszam,
            allapot: r.allapot,
            ar_per_ej: r.ar_per_ej,
            aktiv_foglalasok_szama: 0,
            foglalt_ejszakak: 0,
            szoba_bevetel_ft: 0
        });
    }

    const foglalasokStatuszSzerint = { fuggoben: 0, megerositve: 0, lemondva: 0 };
    const etkezesiAllapotok = {
        keszuloben: { tetelek: 0, adag: 0 },
        elkeszult: { tetelek: 0, adag: 0 },
        kiadva: { tetelek: 0, adag: 0 }
    };
    const etelStatMap = new Map();

    let aktivFoglalasokSzama = 0;
    let osszesFoglaltEjszaka = 0;
    let osszesVendegEjszaka = 0;
    let szobaBevetelFt = 0;
    let etkezesBevetelFt = 0;

    for (const b of bookings) {
        if (foglalasokStatuszSzerint[b.statusz] !== undefined) {
            foglalasokStatuszSzerint[b.statusz] += 1;
        }

        if (b.statusz === 'lemondva') {
            continue;
        }

        aktivFoglalasokSzama += 1;
        const nights = calculateNights(b.erkezes_datum, b.tavozas_datum);
        const roomPrice = Number(b.szoba?.ar_per_ej || 0);
        const bookingRoomRevenue = nights * roomPrice;

        osszesFoglaltEjszaka += nights;
        osszesVendegEjszaka += nights * Number(b.vendegek_szama || 1);
        szobaBevetelFt += bookingRoomRevenue;

        const roomStat = szobaStatMap.get(b.szoba_id);
        if (roomStat) {
            roomStat.aktiv_foglalasok_szama += 1;
            roomStat.foglalt_ejszakak += nights;
            roomStat.szoba_bevetel_ft += bookingRoomRevenue;
        }

        for (const meal of b.etkezesiRendelesek || []) {
            if (mettol && meal.datum < String(mettol)) continue;
            if (meddig && meal.datum > String(meddig)) continue;

            const adag = Number(meal.adag || 0);
            const unitPrice = Number(meal.etel?.ar || 0);
            const mealRevenue = adag * unitPrice;
            etkezesBevetelFt += mealRevenue;

            if (etkezesiAllapotok[meal.statusz]) {
                etkezesiAllapotok[meal.statusz].tetelek += 1;
                etkezesiAllapotok[meal.statusz].adag += adag;
            }

            if (meal.etel) {
                if (!etelStatMap.has(meal.etel.id)) {
                    etelStatMap.set(meal.etel.id, {
                        etel_id: meal.etel.id,
                        nev: meal.etel.nev,
                        kategoria: meal.etel.kategoria,
                        opcio: meal.etel.opcio,
                        rendelesek_szama: 0,
                        osszes_adag: 0,
                        bevetel_ft: 0
                    });
                }
                const foodStat = etelStatMap.get(meal.etel.id);
                foodStat.rendelesek_szama += 1;
                foodStat.osszes_adag += adag;
                foodStat.bevetel_ft += mealRevenue;
            }
        }
    }

    const nepszeruEtelek = [...etelStatMap.values()].sort(
        (a, b) => b.osszes_adag - a.osszes_adag || b.bevetel_ft - a.bevetel_ft
    );

    return {
        idoszak: {
            mettol: mettol || null,
            meddig: meddig || null
        },
        osszesito: {
            felhasznalok_szama: users.length,
            felhasznalok_szerepkor_szerint: felhasznalokSzerepkorSzerint,
            szobak_szama: rooms.length,
            szobak_allapot_szerint: szobakAllapotSzerint,
            foglalasok_szama: bookings.length,
            aktiv_foglalasok_szama: aktivFoglalasokSzama,
            foglalasok_statusz_szerint: foglalasokStatuszSzerint,
            osszes_foglalt_ejszaka: osszesFoglaltEjszaka,
            osszes_vendeg_ejszaka: osszesVendegEjszaka,
            szoba_bevetel_ft: szobaBevetelFt,
            etkezes_bevetel_ft: etkezesBevetelFt,
            osszes_bevetel_ft: szobaBevetelFt + etkezesBevetelFt
        },
        szobak_kihasznaltsaga: [...szobaStatMap.values()],
        nepszeru_etelek: nepszeruEtelek,
        etkezesi_allapot_osszesito: etkezesiAllapotok
    };
}

module.exports = {
    getReports
};
