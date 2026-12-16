const szobaRepository = require('../repositories/szobaRepository');
const szobaService = require('./szobaService');
const { ENGEDELYEZETT_ALLAPOTOK } = require('../middlewares/validateSzoba');

const TAKARITANDO_ALLAPOTOK = ['vendeg_elment', 'takaritast_ker', 'takaritas_alatt'];

const PRIORITAS = {
    vendeg_elment: 1,
    takaritast_ker: 2,
    takaritas_alatt: 3,
    foglalt: 4,
    szabad: 5
};

const TEENDO_SZOVEG = {
    vendeg_elment: 'Vendég elment – végtakarítás szükséges',
    takaritast_ker: 'Lakott szoba – a vendég takarítást kért',
    takaritas_alatt: 'Takarítás folyamatban',
    foglalt: 'Jelenleg lakott (nem kért takarítást)',
    szabad: 'Tiszta, kiadható'
};

function createServiceError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function toCleanerRoom(room) {
    return {
        id: room.id,
        szobaszam: room.szobaszam,
        allapot: room.allapot,
        teendo: TEENDO_SZOVEG[room.allapot] || ''
    };
}

async function getCleaningOverview({ allapot } = {}) {
    if (allapot !== undefined && allapot !== '') {
        if (!ENGEDELYEZETT_ALLAPOTOK.includes(String(allapot))) {
            throw createServiceError(
                `Érvénytelen szobaállapot szűrő! Megengedett értékek: ${ENGEDELYEZETT_ALLAPOTOK.join(', ')}.`,
                400
            );
        }
    }

    const rooms = await szobaRepository.findAllBasic();

    const osszesito = {
        osszes_szoba: rooms.length,
        szabad: 0,
        foglalt: 0,
        takaritast_ker: 0,
        vendeg_elment: 0,
        takaritas_alatt: 0,
        takaritando_szama: 0
    };

    for (const r of rooms) {
        if (osszesito[r.allapot] !== undefined) {
            osszesito[r.allapot] += 1;
        }
        if (TAKARITANDO_ALLAPOTOK.includes(r.allapot)) {
            osszesito.takaritando_szama += 1;
        }
    }

    let list = rooms.map(toCleanerRoom);
    if (allapot !== undefined && allapot !== '') {
        list = list.filter((r) => r.allapot === String(allapot));
    }

    return {
        osszesito,
        szobak: list
    };
}

async function getRoomsNeedingCleaning() {
    const rooms = await szobaRepository.findAllBasic();
    const takaritando = rooms
        .filter((r) => TAKARITANDO_ALLAPOTOK.includes(r.allapot))
        .sort((a, b) => (PRIORITAS[a.allapot] ?? 9) - (PRIORITAS[b.allapot] ?? 9))
        .map(toCleanerRoom);

    return {
        takaritando_szama: takaritando.length,
        szobak: takaritando
    };
}

async function updateCleaningStatus(id, ujAllapot) {
    const parsedId = Number(id);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
        throw createServiceError('Érvénytelen szoba azonosító!', 400);
    }

    const currentRoom = await szobaRepository.findById(parsedId);
    if (!currentRoom) {
        throw createServiceError('A keresett szoba nem található!', 404);
    }

    // Logikus takarítási állapotátmenet ellenőrzése
    if (ujAllapot === 'takaritas_alatt' && currentRoom.allapot === 'szabad') {
        // Már tiszta/szabad szoba is áttörölhető, engedélyezett
    }

    const updated = await szobaService.updateRoomStatus(parsedId, ujAllapot);
    return {
        ...updated,
        teendo: TEENDO_SZOVEG[updated.allapot] || ''
    };
}

module.exports = {
    TAKARITANDO_ALLAPOTOK,
    getCleaningOverview,
    getRoomsNeedingCleaning,
    updateCleaningStatus
};
