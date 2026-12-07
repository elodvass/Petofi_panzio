const etkezesiRendelesRepository = require('../repositories/etkezesiRendelesRepository');

const ENGEDELYEZETT_ETEL_STATUSZOK = ['keszuloben', 'elkeszult', 'kiadva'];
const ENGEDELYEZETT_KATEGORIAK = ['reggeli', 'ebed', 'vacsora'];

const KATEGORIA_SORREND = {
    reggeli: 1,
    ebed: 2,
    vacsora: 3
};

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

function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

async function getMealOrders({ datum, statusz, szoba_id, kategoria, lemondott_is } = {}) {
    let normalizedDatum;
    if (datum !== undefined && datum !== '') {
        normalizedDatum = String(datum).trim();
        if (!isValidISODate(normalizedDatum)) {
            throw createServiceError('Érvénytelen dátumformátum! Használj ÉÉÉÉ-HH-NN formátumot.', 400);
        }
    }

    let normalizedStatusz;
    if (statusz !== undefined && statusz !== '') {
        normalizedStatusz = String(statusz).trim();
        if (!ENGEDELYEZETT_ETEL_STATUSZOK.includes(normalizedStatusz)) {
            throw createServiceError(
                `Érvénytelen ételállapot! Megengedett értékek: ${ENGEDELYEZETT_ETEL_STATUSZOK.join(', ')}.`,
                400
            );
        }
    }

    let normalizedKategoria;
    if (kategoria !== undefined && kategoria !== '') {
        normalizedKategoria = String(kategoria).trim();
        if (!ENGEDELYEZETT_KATEGORIAK.includes(normalizedKategoria)) {
            throw createServiceError(
                `Érvénytelen kategória! Megengedett értékek: ${ENGEDELYEZETT_KATEGORIAK.join(', ')}.`,
                400
            );
        }
    }

    let parsedRoomId;
    if (szoba_id !== undefined && szoba_id !== '') {
        parsedRoomId = Number(szoba_id);
        if (!Number.isInteger(parsedRoomId) || parsedRoomId <= 0) {
            throw createServiceError('Érvénytelen szoba_id paraméter!', 400);
        }
    }

    const includeCancelled = lemondott_is === 'true' || lemondott_is === '1' || lemondott_is === true;

    return etkezesiRendelesRepository.findAllDetailed({
        datum: normalizedDatum,
        statusz: normalizedStatusz,
        szoba_id: parsedRoomId,
        kategoria: normalizedKategoria,
        includeCancelled
    });
}

async function getDailyMealOrders(datum) {
    const targetDate = datum ? String(datum).trim() : getTodayISO();
    if (!isValidISODate(targetDate)) {
        throw createServiceError('Érvénytelen dátumformátum! Használj ÉÉÉÉ-HH-NN formátumot.', 400);
    }

    const rows = await etkezesiRendelesRepository.findAllDetailed({ datum: targetDate });
    const plainRows = rows.map((r) => r.toJSON());

    plainRows.sort((a, b) => {
        const rankA = KATEGORIA_SORREND[a.etel?.kategoria] ?? 4;
        const rankB = KATEGORIA_SORREND[b.etel?.kategoria] ?? 4;
        if (rankA !== rankB) return rankA - rankB;
        const roomA = String(a.foglalas?.szoba?.szobaszam || '');
        const roomB = String(b.foglalas?.szoba?.szobaszam || '');
        return roomA.localeCompare(roomB, 'hu');
    });

    const osszesAdag = plainRows.reduce((sum, item) => sum + Number(item.adag || 0), 0);

    return {
        datum: targetDate,
        osszes_rendeles: plainRows.length,
        osszes_adag: osszesAdag,
        rendelesek: plainRows
    };
}

async function getMealOrdersByRoom(datum) {
    const targetDate = datum ? String(datum).trim() : getTodayISO();
    if (!isValidISODate(targetDate)) {
        throw createServiceError('Érvénytelen dátumformátum! Használj ÉÉÉÉ-HH-NN formátumot.', 400);
    }

    const rows = await etkezesiRendelesRepository.findAllDetailed({ datum: targetDate });
    const plainRows = rows.map((r) => r.toJSON());

    const menuMap = new Map();
    const roomMap = new Map();
    let osszesAdag = 0;

    for (const row of plainRows) {
        const adag = Number(row.adag || 0);
        osszesAdag += adag;

        const etel = row.etel;
        if (etel) {
            if (!menuMap.has(etel.id)) {
                menuMap.set(etel.id, {
                    etel_id: etel.id,
                    nev: etel.nev,
                    kategoria: etel.kategoria,
                    opcio: etel.opcio,
                    osszes_adag: 0,
                    keszuloben_adag: 0,
                    elkeszult_adag: 0,
                    kiadva_adag: 0
                });
            }
            const menuAgg = menuMap.get(etel.id);
            menuAgg.osszes_adag += adag;
            if (row.statusz === 'elkeszult') menuAgg.elkeszult_adag += adag;
            else if (row.statusz === 'kiadva') menuAgg.kiadva_adag += adag;
            else menuAgg.keszuloben_adag += adag;
        }

        const szoba = row.foglalas?.szoba;
        const roomKey = szoba ? szoba.id : `foglalas_${row.foglalas_id}`;
        if (!roomMap.has(roomKey)) {
            roomMap.set(roomKey, {
                szoba_id: szoba?.id || null,
                szobaszam: szoba?.szobaszam || 'Ismeretlen',
                foglalas_id: row.foglalas_id,
                vendeg_nev: row.foglalas?.felhasznalo?.nev || null,
                osszes_adag: 0,
                etelek: []
            });
        }
        const roomAgg = roomMap.get(roomKey);
        roomAgg.osszes_adag += adag;
        roomAgg.etelek.push({
            rendeles_id: row.id,
            etel_id: etel?.id,
            nev: etel?.nev,
            kategoria: etel?.kategoria,
            opcio: etel?.opcio,
            adag,
            statusz: row.statusz
        });
    }

    const menuOsszesito = [...menuMap.values()].sort((a, b) => {
        const rankA = KATEGORIA_SORREND[a.kategoria] ?? 4;
        const rankB = KATEGORIA_SORREND[b.kategoria] ?? 4;
        if (rankA !== rankB) return rankA - rankB;
        return String(a.opcio).localeCompare(String(b.opcio));
    });

    const szobak = [...roomMap.values()].sort((a, b) =>
        String(a.szobaszam).localeCompare(String(b.szobaszam), 'hu')
    );

    for (const room of szobak) {
        room.etelek.sort((a, b) => {
            const rankA = KATEGORIA_SORREND[a.kategoria] ?? 4;
            const rankB = KATEGORIA_SORREND[b.kategoria] ?? 4;
            return rankA - rankB;
        });
    }

    return {
        datum: targetDate,
        osszes_adag: osszesAdag,
        menu_osszesito: menuOsszesito,
        szobak
    };
}

async function getMealOrderById(id) {
    const parsedId = Number(id);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
        throw createServiceError('Érvénytelen étkezési rendelés azonosító!', 400);
    }

    const order = await etkezesiRendelesRepository.findByIdDetailed(parsedId);
    if (!order) {
        throw createServiceError('A keresett étkezési rendelés nem található!', 404);
    }

    return order;
}

async function updateMealOrderStatus(id, statusz) {
    const parsedId = Number(id);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
        throw createServiceError('Érvénytelen étkezési rendelés azonosító!', 400);
    }

    if (!statusz || !ENGEDELYEZETT_ETEL_STATUSZOK.includes(String(statusz))) {
        throw createServiceError(
            `Érvénytelen ételállapot! Megengedett értékek: ${ENGEDELYEZETT_ETEL_STATUSZOK.join(', ')}.`,
            400
        );
    }

    const updated = await etkezesiRendelesRepository.updateStatus(parsedId, String(statusz));
    if (!updated) {
        throw createServiceError('A keresett étkezési rendelés nem található!', 404);
    }

    return updated;
}

module.exports = {
    ENGEDELYEZETT_ETEL_STATUSZOK,
    getMealOrders,
    getDailyMealOrders,
    getMealOrdersByRoom,
    getMealOrderById,
    updateMealOrderStatus
};
