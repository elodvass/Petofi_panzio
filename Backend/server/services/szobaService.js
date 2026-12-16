const szobaRepository = require('../repositories/szobaRepository');
const { ENGEDELYEZETT_ALLAPOTOK } = require('../middlewares/validateSzoba');

function createServiceError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function toPublicRoom(roomModelOrPlain) {
    const r = typeof roomModelOrPlain.toJSON === 'function' ? roomModelOrPlain.toJSON() : roomModelOrPlain;
    return {
        id: r.id,
        szobaszam: r.szobaszam,
        ferohely: r.ferohely,
        ar_per_ej: r.ar_per_ej,
        leiras: r.leiras,
        felszerelesek: (r.felszerelesek || []).map((f) => ({
            id: f.id,
            nev: f.nev
        }))
    };
}

function toAdminRoom(roomModelOrPlain) {
    const r = typeof roomModelOrPlain.toJSON === 'function' ? roomModelOrPlain.toJSON() : roomModelOrPlain;
    return {
        id: r.id,
        szobaszam: r.szobaszam,
        ferohely: r.ferohely,
        ar_per_ej: r.ar_per_ej,
        leiras: r.leiras,
        allapot: r.allapot,
        felszerelesek: (r.felszerelesek || []).map((f) => ({
            id: f.id,
            nev: f.nev
        }))
    };
}

async function getAllRooms({ erkezes, tavozas, vendegek_szama } = {}) {
    const rooms = await szobaRepository.findAllWithFelszerelesek();
    let result = rooms.map(toPublicRoom);

    if (vendegek_szama !== undefined && vendegek_szama !== '') {
        const minGuests = Number(vendegek_szama);
        result = result.filter((room) => room.ferohely >= minGuests);
    }

    if (erkezes && tavozas) {
        const bookedRoomIds = await szobaRepository.findBookedRoomIdsInRange(
            String(erkezes).trim(),
            String(tavozas).trim()
        );
        result = result.filter((room) => !bookedRoomIds.has(room.id));
    }

    return result;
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

    return toPublicRoom(room);
}

async function createRoom({ szobaszam, ferohely, ar_per_ej, leiras, allapot = 'szabad', felszereles_idk = [] }) {
    const existing = await szobaRepository.findBySzobaszam(szobaszam);
    if (existing) {
        throw createServiceError('Már létezik szoba ezzel a szobaszámmal!', 409);
    }

    try {
        const created = await szobaRepository.createRoom({
            roomData: {
                szobaszam,
                ferohely,
                ar_per_ej,
                leiras,
                allapot
            },
            felszereles_idk
        });
        return toAdminRoom(created);
    } catch (error) {
        if (error.name === 'SequelizeUniqueConstraintError') {
            throw createServiceError('Már létezik szoba ezzel a szobaszámmal!', 409);
        }
        throw error;
    }
}

async function updateRoom(id, { szobaszam, ferohely, ar_per_ej, leiras, allapot, felszereles_idk }) {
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
        felszereles_idk
    });

    if (!updated) {
        throw createServiceError('A keresett szoba nem található!', 404);
    }

    return toAdminRoom(updated);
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

    return {
        id: updated.id,
        szobaszam: updated.szobaszam,
        allapot: updated.allapot
    };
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
