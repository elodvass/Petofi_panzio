const etelRepository = require('../repositories/etelRepository');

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

function toListEtel(row) {
    return {
        id: row.id,
        nev: row.nev,
        kategoria: row.kategoria,
        ar: row.ar
    };
}

function toDetailEtel(row) {
    return {
        id: row.id,
        nev: row.nev,
        kategoria: row.kategoria,
        leiras: row.leiras,
        ar: row.ar
    };
}

async function getAllMenuItems({ kategoria } = {}) {
    const normalizedCategory = kategoria ? String(kategoria).trim() : undefined;
    const rows = await etelRepository.findAll({ kategoria: normalizedCategory });

    return [...rows]
        .sort((a, b) => {
            const rankA = KATEGORIA_SORREND[a.kategoria] ?? 4;
            const rankB = KATEGORIA_SORREND[b.kategoria] ?? 4;
            if (rankA !== rankB) return rankA - rankB;
            return a.id - b.id;
        })
        .map(toListEtel);
}

async function getMenuItemById(id) {
    const parsedId = Number(id);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
        throw createServiceError('Érvénytelen étel azonosító!', 400);
    }

    const etel = await etelRepository.findById(parsedId);
    if (!etel) {
        throw createServiceError('A keresett étel nem található!', 404);
    }

    return toDetailEtel(etel);
}

async function createMenuItem({ nev, kategoria, leiras, ar }) {
    const created = await etelRepository.createEtel({
        nev,
        kategoria,
        leiras,
        ar
    });
    return toDetailEtel(created);
}

async function updateMenuItem(id, { nev, kategoria, leiras, ar }) {
    const parsedId = Number(id);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
        throw createServiceError('Érvénytelen étel azonosító!', 400);
    }

    const updateData = {};
    if (nev !== undefined) updateData.nev = nev;
    if (kategoria !== undefined) updateData.kategoria = kategoria;
    if (leiras !== undefined) updateData.leiras = leiras;
    if (ar !== undefined) updateData.ar = ar;

    const updated = await etelRepository.updateEtel(parsedId, updateData);
    if (!updated) {
        throw createServiceError('A keresett étel nem található!', 404);
    }

    return toDetailEtel(updated);
}

async function deleteMenuItem(id) {
    const parsedId = Number(id);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
        throw createServiceError('Érvénytelen étel azonosító!', 400);
    }

    const deleted = await etelRepository.deleteEtelById(parsedId);
    if (!deleted) {
        throw createServiceError('A keresett étel nem található!', 404);
    }
}

module.exports = {
    getAllMenuItems,
    getMenuItemById,
    createMenuItem,
    updateMenuItem,
    deleteMenuItem
};
