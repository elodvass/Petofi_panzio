const szobaRepository = require('../repositories/szobaRepository');
const foglalasRepository = require('../repositories/foglalasRepository');
const szobaService = require('./szobaService');
const { ENGEDELYEZETT_ALLAPOTOK } = require('../middlewares/validateSzoba');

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

async function getCleaningOverview({ datum, allapot } = {}) {
    const targetDate = datum !== undefined && datum !== '' ? String(datum).trim() : getTodayISO();
    if (!isValidISODate(targetDate)) {
        throw createServiceError('Érvénytelen dátumformátum! Használj ÉÉÉÉ-HH-NN formátumot.', 400);
    }

    if (allapot !== undefined && allapot !== '') {
        if (!ENGEDELYEZETT_ALLAPOTOK.includes(String(allapot))) {
            throw createServiceError(
                `Érvénytelen szobaállapot szűrő! Megengedett értékek: ${ENGEDELYEZETT_ALLAPOTOK.join(', ')}.`,
                400
            );
        }
    }

    const [rooms, activeBookings] = await Promise.all([
        szobaRepository.findAllWithFelszerelesek(),
        foglalasRepository.findActiveTouchingDate(targetDate)
    ]);

    const checkoutRoomIds = new Set();
    const checkinRoomIds = new Set();
    const occupiedRoomIds = new Set();

    for (const booking of activeBookings) {
        if (booking.tavozas_datum === targetDate) {
            checkoutRoomIds.add(booking.szoba_id);
        }
        if (booking.erkezes_datum === targetDate) {
            checkinRoomIds.add(booking.szoba_id);
        }
        if (booking.erkezes_datum <= targetDate && booking.tavozas_datum > targetDate) {
            occupiedRoomIds.add(booking.szoba_id);
        }
    }

    const osszesito = {
        osszes_szoba: rooms.length,
        szabad: 0,
        foglalt: 0,
        takaritas_alatt: 0,
        takaritando_szobak_szama: 0,
        ma_tavozik_szobak_szama: 0,
        ma_erkezik_szobak_szama: 0
    };

    const enrichedRooms = rooms.map((roomModel) => {
        const room = roomModel.toJSON();
        const maTavozik = checkoutRoomIds.has(room.id);
        const maErkezik = checkinRoomIds.has(room.id);
        const jelenlegLakott = occupiedRoomIds.has(room.id);
        const takaritando = room.allapot === 'takaritas_alatt' || maTavozik;

        if (osszesito[room.allapot] !== undefined) {
            osszesito[room.allapot] += 1;
        }
        if (takaritando) {
            osszesito.takaritando_szobak_szama += 1;
        }
        if (maTavozik) {
            osszesito.ma_tavozik_szobak_szama += 1;
        }
        if (maErkezik) {
            osszesito.ma_erkezik_szobak_szama += 1;
        }

        let takaritasiTeendo = 'Nincs azonnali teendő';
        if (room.allapot === 'takaritas_alatt') {
            takaritasiTeendo = 'Takarítás folyamatban';
        } else if (maTavozik && maErkezik) {
            takaritasiTeendo = 'Sürgős takarítás (ma távozó és érkező vendég)';
        } else if (maTavozik) {
            takaritasiTeendo = 'Takarítandó (ma távozó vendég után)';
        }

        return {
            id: room.id,
            szobaszam: room.szobaszam,
            ferohely: room.ferohely,
            leiras: room.leiras,
            allapot: room.allapot,
            ma_tavozik: maTavozik,
            ma_erkezik: maErkezik,
            jelenleg_lakott: jelenlegLakott,
            takaritando,
            takaritasi_teendo: takaritasiTeendo,
            felszerelesek: room.felszerelesek || []
        };
    });

    const filteredRooms =
        allapot !== undefined && allapot !== ''
            ? enrichedRooms.filter((r) => r.allapot === String(allapot))
            : enrichedRooms;

    return {
        datum: targetDate,
        osszesito,
        szobak: filteredRooms
    };
}

async function getRoomsNeedingCleaning({ datum } = {}) {
    const overview = await getCleaningOverview({ datum });
    const takaritandoSzobak = overview.szobak.filter((r) => r.takaritando);
    return {
        datum: overview.datum,
        takaritando_szobak_szama: takaritandoSzobak.length,
        szobak: takaritandoSzobak
    };
}

async function startCleaning(id) {
    return szobaService.updateRoomStatus(id, 'takaritas_alatt');
}

async function finishCleaning(id) {
    return szobaService.updateRoomStatus(id, 'szabad');
}

async function setCleaningStatus(id, allapot) {
    return szobaService.updateRoomStatus(id, allapot);
}

module.exports = {
    getCleaningOverview,
    getRoomsNeedingCleaning,
    startCleaning,
    finishCleaning,
    setCleaningStatus
};
