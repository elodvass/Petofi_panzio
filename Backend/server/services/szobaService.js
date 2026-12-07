const szobaRepository = require('../repositories/szobaRepository');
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

async function getAllRooms({ erkezes, tavozas, csak_szabad, allapot } = {}) {
    if (allapot !== undefined && allapot !== '') {
        if (!ENGEDELYEZETT_ALLAPOTOK.includes(String(allapot))) {
            throw createServiceError(
                `Érvénytelen állapot szűrő! Megengedett értékek: ${ENGEDELYEZETT_ALLAPOTOK.join(', ')}.`,
                400
            );
        }
    }

    const rooms = await szobaRepository.findAllWithFelszerelesek();
    let plainRooms = rooms.map((room) => room.toJSON());

    if (allapot !== undefined && allapot !== '') {
        plainRooms = plainRooms.filter((room) => room.allapot === String(allapot));
    }

    if (!erkezes && !tavozas) {
        return plainRooms;
    }

    if (!erkezes || !tavozas) {
        throw createServiceError('A dátum szerinti szűréshez az érkezés és távozás dátumát együtt add meg!', 400);
    }

    if (!isValidISODate(erkezes) || !isValidISODate(tavozas)) {
        throw createServiceError('Érvénytelen dátumformátum! Használj ÉÉÉÉ-HH-NN formátumot.', 400);
    }

    if (erkezes >= tavozas) {
        throw createServiceError('A távozás dátumának későbbre kell esnie az érkezés dátumánál!', 400);
    }

    const bookedRoomIds = await szobaRepository.findBookedRoomIdsInRange(erkezes, tavozas);
    const roomsWithAvailability = plainRooms.map((room) => ({
        ...room,
        szabad_a_datumra: !bookedRoomIds.has(room.id)
    }));

    if (csak_szabad === 'true' || csak_szabad === '1' || csak_szabad === true) {
        return roomsWithAvailability.filter((room) => room.szabad_a_datumra);
    }

    return roomsWithAvailability;
}

async function getRoomById(id) {
    const parsedId = Number(id);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
        throw createServiceError('Érvénytelen szoba azonosító!', 400);
    }

    const room = await szobaRepository.findByIdWithFelszerelesek(parsedId);
    if (!room) {
        throw createServiceError('A keresett szoba nem található!', 404);
    }

    return room;
}

async function createRoom({ szobaszam, ferohely, ar_per_ej, leiras, allapot = 'szabad', felszereles_idk, felszerelesek }) {
    const existing = await szobaRepository.findBySzobaszam(szobaszam);
    if (existing) {
        throw createServiceError('Már létezik szoba ezzel a szobaszámmal!', 409);
    }

    try {
        return await szobaRepository.createRoom({
            roomData: {
                szobaszam,
                ferohely,
                ar_per_ej,
                leiras,
                allapot
            },
            felszereles_idk,
            felszerelesek
        });
    } catch (error) {
        if (error.name === 'SequelizeUniqueConstraintError') {
            throw createServiceError('Már létezik szoba ezzel a szobaszámmal!', 409);
        }
        throw error;
    }
}

async function updateRoom(id, { szobaszam, ferohely, ar_per_ej, leiras, allapot, felszereles_idk, felszerelesek }) {
    const parsedId = Number(id);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
        throw createServiceError('Érvénytelen szoba azonosító!', 400);
    }

    if (szobaszam !== undefined) {
        const conflict = await szobaRepository.findBySzobaszam(szobaszam);
        if (conflict && conflict.id !== parsedId) {
            throw createServiceError('Már létezik másik szoba ezzel a szobaszámmal!', 409);
        }
    }

    const roomData = {};
    if (szobaszam !== undefined) roomData.szobaszam = szobaszam;
    if (ferohely !== undefined) roomData.ferohely = ferohely;
    if (ar_per_ej !== undefined) roomData.ar_per_ej = ar_per_ej;
    if (leiras !== undefined) roomData.leiras = leiras;
    if (allapot !== undefined) roomData.allapot = allapot;

    const updated = await szobaRepository.updateRoom(parsedId, {
        roomData,
        felszereles_idk,
        felszerelesek
    });

    if (!updated) {
        throw createServiceError('A keresett szoba nem található!', 404);
    }

    return updated;
}

async function updateRoomStatus(id, allapot) {
    const parsedId = Number(id);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
        throw createServiceError('Érvénytelen szoba azonosító!', 400);
    }

    if (!ENGEDELYEZETT_ALLAPOTOK.includes(allapot)) {
        throw createServiceError(
            `Érvénytelen szobaállapot! Megengedett értékek: ${ENGEDELYEZETT_ALLAPOTOK.join(', ')}.`,
            400
        );
    }

    const updated = await szobaRepository.updateAllapot(parsedId, allapot);
    if (!updated) {
        throw createServiceError('A keresett szoba nem található!', 404);
    }

    return updated;
}

async function deleteRoom(id) {
    const parsedId = Number(id);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
        throw createServiceError('Érvénytelen szoba azonosító!', 400);
    }

    const deleted = await szobaRepository.deleteById(parsedId);
    if (!deleted) {
        throw createServiceError('A keresett szoba nem található!', 404);
    }
}

module.exports = {
    getAllRooms,
    getRoomById,
    createRoom,
    updateRoom,
    updateRoomStatus,
    deleteRoom
};
