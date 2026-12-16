const etkezesiRendelesRepository = require('../repositories/etkezesiRendelesRepository');
const { ENGEDELYEZETT_RENDELES_STATUSZOK } = require('../middlewares/validateEtkezesiRendeles');

const NAPSZAK_SORREND = {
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

function toKitchenOrderDto(rowModel) {
    const r = typeof rowModel.toJSON === 'function' ? rowModel.toJSON() : rowModel;
    return {
        id: r.id,
        datum: r.datum,
        napszak: r.napszak,
        szobaszam: r.foglalas?.szoba?.szobaszam || '',
        etel_id: r.etel_id,
        etel_nev: r.etel?.nev || '',
        adag: r.adag,
        megjegyzes: r.megjegyzes || null,
        statusz: r.statusz,
        kezelo_konyhas_nev: r.kezeloKonyhas?.nev || null,
        kiadva_ido: r.kiadva_ido || null
    };
}

async function getMealOrders({ datum, napszak, statusz, szoba_id } = {}) {
    const rows = await etkezesiRendelesRepository.findAllDetailed({
        datum: datum ? String(datum).trim() : undefined,
        napszak: napszak ? String(napszak).trim() : undefined,
        statusz: statusz ? String(statusz).trim() : undefined,
        szoba_id: szoba_id ? Number(szoba_id) : undefined
    });

    const list = rows.map(toKitchenOrderDto);
    list.sort((a, b) => {
        if (a.datum !== b.datum) return a.datum.localeCompare(b.datum);
        const rankA = NAPSZAK_SORREND[a.napszak] ?? 4;
        const rankB = NAPSZAK_SORREND[b.napszak] ?? 4;
        if (rankA !== rankB) return rankA - rankB;
        return String(a.szobaszam).localeCompare(String(b.szobaszam), 'hu');
    });

    return list;
}

async function getDailyMealOrders(datum) {
    const targetDate = datum ? String(datum).trim() : getTodayISO();
    if (!isValidISODate(targetDate)) {
        throw createServiceError('Érvénytelen dátumformátum! Használj ÉÉÉÉ-HH-NN formátumot.', 400);
    }

    const rendelesek = await getMealOrders({ datum: targetDate });
    const osszesAdag = rendelesek.reduce((sum, item) => sum + Number(item.adag || 0), 0);

    return {
        datum: targetDate,
        osszes_rendeles: rendelesek.length,
        osszes_adag: osszesAdag,
        rendelesek
    };
}

async function getMealOrdersByRoom(datum) {
    const targetDate = datum ? String(datum).trim() : getTodayISO();
    if (!isValidISODate(targetDate)) {
        throw createServiceError('Érvénytelen dátumformátum! Használj ÉÉÉÉ-HH-NN formátumot.', 400);
    }

    const rendelesek = await getMealOrders({ datum: targetDate });
    const etelMap = new Map();
    const roomMap = new Map();
    let osszesAdag = 0;

    for (const row of rendelesek) {
        const adag = Number(row.adag || 0);
        osszesAdag += adag;

        if (!etelMap.has(row.etel_id)) {
            etelMap.set(row.etel_id, {
                etel_id: row.etel_id,
                nev: row.etel_nev,
                napszak: row.napszak,
                osszes_adag: 0,
                leadva_adag: 0,
                keszuloben_adag: 0,
                elkeszult_adag: 0,
                kiadva_adag: 0
            });
        }
        const agg = etelMap.get(row.etel_id);
        agg.osszes_adag += adag;
        if (row.statusz === 'keszuloben') agg.keszuloben_adag += adag;
        else if (row.statusz === 'elkeszult') agg.elkeszult_adag += adag;
        else if (row.statusz === 'kiadva') agg.kiadva_adag += adag;
        else agg.leadva_adag += adag;

        const roomKey = row.szobaszam || 'Ismeretlen';
        if (!roomMap.has(roomKey)) {
            roomMap.set(roomKey, {
                szobaszam: roomKey,
                osszes_adag: 0,
                etelek: []
            });
        }
        const roomAgg = roomMap.get(roomKey);
        roomAgg.osszes_adag += adag;
        roomAgg.etelek.push({
            rendeles_id: row.id,
            napszak: row.napszak,
            nev: row.etel_nev,
            adag,
            megjegyzes: row.megjegyzes,
            statusz: row.statusz,
            kezelo_konyhas_nev: row.kezelo_konyhas_nev
        });
    }

    const etelOsszesito = [...etelMap.values()].sort((a, b) => {
        const rankA = NAPSZAK_SORREND[a.napszak] ?? 4;
        const rankB = NAPSZAK_SORREND[b.napszak] ?? 4;
        if (rankA !== rankB) return rankA - rankB;
        return a.nev.localeCompare(b.nev, 'hu');
    });

    const szobak = [...roomMap.values()].sort((a, b) =>
        String(a.szobaszam).localeCompare(String(b.szobaszam), 'hu')
    );

    return {
        datum: targetDate,
        osszes_adag: osszesAdag,
        etel_osszesito: etelOsszesito,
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

    return toKitchenOrderDto(order);
}

async function updateMealOrderStatus(id, statusz, konyhasUserId) {
    const parsedId = Number(id);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
        throw createServiceError('Érvénytelen étkezési rendelés azonosító!', 400);
    }

    if (!statusz || !ENGEDELYEZETT_RENDELES_STATUSZOK.includes(String(statusz))) {
        throw createServiceError(
            `Érvénytelen ételrendelés-állapot! Megengedett értékek: ${ENGEDELYEZETT_RENDELES_STATUSZOK.join(', ')}.`,
            400
        );
    }

    const updated = await etkezesiRendelesRepository.updateStatus(parsedId, {
        statusz: String(statusz),
        kezelo_konyhas_id: konyhasUserId || null
    });

    if (!updated) {
        throw createServiceError('A keresett étkezési rendelés nem található!', 404);
    }

    return toKitchenOrderDto(updated);
}

module.exports = {
    getMealOrders,
    getDailyMealOrders,
    getMealOrdersByRoom,
    getMealOrderById,
    updateMealOrderStatus
};
