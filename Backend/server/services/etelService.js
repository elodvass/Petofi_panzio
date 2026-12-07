const etelRepository = require('../repositories/etelRepository');
const {
    ENGEDELYEZETT_KATEGORIAK,
    ENGEDELYEZETT_OPCIOK,
    checkKategoriaOpcioPair
} = require('../middlewares/validateEtel');

const MAX_ADAG_KATEGORIANKENT = 5;

const KATEGORIA_SORREND = {
    reggeli: 1,
    ebed: 2,
    vacsora: 3
};

const OPCIO_SORREND = {
    fix: 1,
    A: 2,
    B: 3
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

function enumerateDatesInclusive(startDate, endDate) {
    const dates = [];
    const [sy, sm, sd] = startDate.split('-').map(Number);
    const [ey, em, ed] = endDate.split('-').map(Number);
    const current = new Date(Date.UTC(sy, sm - 1, sd));
    const end = new Date(Date.UTC(ey, em - 1, ed));

    while (current <= end) {
        const y = current.getUTCFullYear();
        const m = String(current.getUTCMonth() + 1).padStart(2, '0');
        const d = String(current.getUTCDate()).padStart(2, '0');
        dates.push(`${y}-${m}-${d}`);
        current.setUTCDate(current.getUTCDate() + 1);
    }

    return dates;
}

function buildDailyMenuResponse(datum, menuRows, fallbackFoods) {
    const plainFallback = fallbackFoods.map((f) => (typeof f.toJSON === 'function' ? f.toJSON() : f));

    const findSlot = (kategoria, opcio) => {
        const match = menuRows.find(
            (row) => row.kategoria === kategoria && row.opcio === opcio && row.etel
        );
        if (match) {
            return typeof match.etel.toJSON === 'function' ? match.etel.toJSON() : match.etel;
        }
        return plainFallback.find((food) => food.kategoria === kategoria && food.opcio === opcio) || null;
    };

    const reggeli = findSlot('reggeli', 'fix');
    const ebedA = findSlot('ebed', 'A');
    const ebedB = findSlot('ebed', 'B');
    const vacsora = findSlot('vacsora', 'fix');

    return {
        datum,
        max_adag_kategoriankent: MAX_ADAG_KATEGORIANKENT,
        reggeli,
        ebed: [ebedA, ebedB].filter(Boolean),
        vacsora
    };
}

async function getAllMenuItems() {
    const rows = await etelRepository.findAllOrderedById();

    return [...rows].sort((a, b) => {
        const rankA = KATEGORIA_SORREND[a.kategoria] ?? 4;
        const rankB = KATEGORIA_SORREND[b.kategoria] ?? 4;
        if (rankA !== rankB) return rankA - rankB;
        const optA = OPCIO_SORREND[a.opcio] ?? 4;
        const optB = OPCIO_SORREND[b.opcio] ?? 4;
        if (optA !== optB) return optA - optB;
        return a.id - b.id;
    });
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

    return etel;
}

async function createMenuItem({ nev, kategoria, opcio, leiras, ar }) {
    const pairError = checkKategoriaOpcioPair(kategoria, opcio);
    if (pairError) {
        throw createServiceError(pairError, 400);
    }

    return etelRepository.createEtel({
        nev,
        kategoria,
        opcio,
        leiras,
        ar
    });
}

async function updateMenuItem(id, { nev, kategoria, opcio, leiras, ar }) {
    const parsedId = Number(id);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
        throw createServiceError('Érvénytelen étel azonosító!', 400);
    }

    const existing = await etelRepository.findById(parsedId);
    if (!existing) {
        throw createServiceError('A keresett étel nem található!', 404);
    }

    const nextKategoria = kategoria !== undefined ? kategoria : existing.kategoria;
    let nextOpcio = opcio !== undefined ? opcio : existing.opcio;

    if (kategoria !== undefined && opcio === undefined && (nextKategoria === 'reggeli' || nextKategoria === 'vacsora')) {
        nextOpcio = 'fix';
    }

    const pairError = checkKategoriaOpcioPair(nextKategoria, nextOpcio);
    if (pairError) {
        throw createServiceError(pairError, 400);
    }

    const updateData = {
        kategoria: nextKategoria,
        opcio: nextOpcio
    };
    if (nev !== undefined) updateData.nev = nev;
    if (leiras !== undefined) updateData.leiras = leiras;
    if (ar !== undefined) updateData.ar = ar;

    return etelRepository.updateEtel(parsedId, updateData);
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

async function getDailyMenu(datum) {
    const targetDate = datum || getTodayISO();
    if (!isValidISODate(targetDate)) {
        throw createServiceError('Érvénytelen dátumformátum! Használj ÉÉÉÉ-HH-NN formátumot.', 400);
    }

    const [menuRows, allFoods] = await Promise.all([
        etelRepository.findDailyMenusByDate(targetDate),
        etelRepository.findAllOrderedById()
    ]);

    return buildDailyMenuResponse(targetDate, menuRows, allFoods);
}

async function getDailyMenusForRange(erkezes, tavozas) {
    if (!isValidISODate(erkezes) || !isValidISODate(tavozas)) {
        throw createServiceError('Érvénytelen dátumformátum! Használj ÉÉÉÉ-HH-NN formátumot.', 400);
    }

    if (erkezes > tavozas) {
        throw createServiceError('A záró dátum nem lehet korábbi a kezdő dátumnál!', 400);
    }

    const dates = enumerateDatesInclusive(erkezes, tavozas);
    if (dates.length > 31) {
        throw createServiceError('Egyszerre legfeljebb 31 nap napi menüje kérhető le.', 400);
    }

    const [menuRows, allFoods] = await Promise.all([
        etelRepository.findDailyMenusByDateRange(erkezes, tavozas),
        etelRepository.findAllOrderedById()
    ]);

    const rowsByDate = new Map();
    for (const row of menuRows) {
        if (!rowsByDate.has(row.datum)) rowsByDate.set(row.datum, []);
        rowsByDate.get(row.datum).push(row);
    }

    return dates.map((d) => buildDailyMenuResponse(d, rowsByDate.get(d) || [], allFoods));
}

async function setDailyMenu({
    datum,
    reggeli_etel_id,
    ebed_a_etel_id,
    ebed_b_etel_id,
    vacsora_etel_id,
    tetelek
}) {
    if (!isValidISODate(datum)) {
        throw createServiceError('Érvénytelen dátumformátum! Használj ÉÉÉÉ-HH-NN formátumot.', 400);
    }

    const slotsMap = new Map();

    const addSlot = (kategoria, opcio, rawEtelId) => {
        if (!ENGEDELYEZETT_KATEGORIAK.includes(kategoria)) {
            throw createServiceError(`Érvénytelen menükategória: ${kategoria}`, 400);
        }
        if (!ENGEDELYEZETT_OPCIOK.includes(opcio)) {
            throw createServiceError(`Érvénytelen menüopció: ${opcio}`, 400);
        }
        const pairErr = checkKategoriaOpcioPair(kategoria, opcio);
        if (pairErr) {
            throw createServiceError(pairErr, 400);
        }

        const parsedId = Number(rawEtelId);
        if (!Number.isInteger(parsedId) || parsedId <= 0) {
            throw createServiceError(`Érvénytelen étel azonosító a(z) ${kategoria} (${opcio}) tételnél!`, 400);
        }

        slotsMap.set(`${kategoria}|${opcio}`, {
            kategoria,
            opcio,
            etel_id: parsedId
        });
    };

    if (reggeli_etel_id !== undefined) addSlot('reggeli', 'fix', reggeli_etel_id);
    if (ebed_a_etel_id !== undefined) addSlot('ebed', 'A', ebed_a_etel_id);
    if (ebed_b_etel_id !== undefined) addSlot('ebed', 'B', ebed_b_etel_id);
    if (vacsora_etel_id !== undefined) addSlot('vacsora', 'fix', vacsora_etel_id);

    if (Array.isArray(tetelek)) {
        for (const item of tetelek) {
            if (!item || typeof item !== 'object') {
                throw createServiceError('Érvénytelen napi menü tétel formátum!', 400);
            }
            const kat = String(item.kategoria || '').trim();
            const opc = item.opcio !== undefined ? String(item.opcio).trim() : kat === 'ebed' ? '' : 'fix';
            addSlot(kat, opc, item.etel_id);
        }
    }

    const slots = [...slotsMap.values()];
    if (slots.length === 0) {
        throw createServiceError('Legalább egy napi menü tételt meg kell adni!', 400);
    }

    const uniqueEtelIds = [...new Set(slots.map((s) => s.etel_id))];
    const foundFoods = await etelRepository.findByIds(uniqueEtelIds);
    const foodsById = new Map(foundFoods.map((f) => [f.id, f]));

    for (const slot of slots) {
        const food = foodsById.get(slot.etel_id);
        if (!food) {
            throw createServiceError(`A megadott étel (ID: ${slot.etel_id}) nem található az étlapon!`, 404);
        }
        if (food.kategoria !== slot.kategoria || food.opcio !== slot.opcio) {
            throw createServiceError(
                `A(z) "${food.nev}" étel (${food.kategoria}/${food.opcio}) nem állítható be ${slot.kategoria} (${slot.opcio}) menüként!`,
                400
            );
        }
    }

    await etelRepository.upsertDailyMenuSlots(datum, slots);
    return getDailyMenu(datum);
}

async function resetDailyMenu(datum) {
    if (!datum || !isValidISODate(String(datum))) {
        throw createServiceError('A napi menü törléséhez érvényes ?datum=ÉÉÉÉ-HH-NN paraméter szükséges!', 400);
    }

    const deletedCount = await etelRepository.deleteDailyMenuByDate(String(datum));
    return {
        datum: String(datum),
        torolt_tetelek: deletedCount
    };
}

module.exports = {
    MAX_ADAG_KATEGORIANKENT,
    getAllMenuItems,
    getMenuItemById,
    createMenuItem,
    updateMenuItem,
    deleteMenuItem,
    getDailyMenu,
    getDailyMenusForRange,
    setDailyMenu,
    resetDailyMenu
};
