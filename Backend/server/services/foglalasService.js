const felhasznaloRepository = require('../repositories/felhasznaloRepository');
const szobaRepository = require('../repositories/szobaRepository');
const foglalasRepository = require('../repositories/foglalasRepository');
const etelRepository = require('../repositories/etelRepository');
const { ENGEDELYEZETT_STATUSZOK, VENDEG_SZOBA_JELZESEK } = require('../middlewares/validateFoglalas');

function createServiceError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function calculateNights(erkezes, tavozas) {
    const [sy, sm, sd] = erkezes.split('-').map(Number);
    const [ey, em, ed] = tavozas.split('-').map(Number);
    const startUtc = Date.UTC(sy, sm - 1, sd);
    const endUtc = Date.UTC(ey, em - 1, ed);
    return Math.max(0, Math.round((endUtc - startUtc) / (24 * 60 * 60 * 1000)));
}

function toLeanBooking(bookingModel, includeGuestInfo = false) {
    const b = typeof bookingModel.toJSON === 'function' ? bookingModel.toJSON() : bookingModel;
    const nights = calculateNights(b.erkezes_datum, b.tavozas_datum);
    const szobaAr = Number(b.szoba?.ar_per_ej || 0) * nights;

    const etkezesek = (b.etkezesiRendelesek || []).map((m) => ({
        id: m.id,
        datum: m.datum,
        napszak: m.napszak,
        etel_nev: m.etel?.nev || '',
        adag: m.adag,
        egysegar: m.egysegar,
        megjegyzes: m.megjegyzes || null,
        statusz: m.statusz
    }));

    const etkezesAr = etkezesek.reduce((sum, item) => sum + Number(item.adag) * Number(item.egysegar || 0), 0);

    const dto = {
        id: b.id,
        felhasznalo_id: b.felhasznalo_id,
        szoba_id: b.szoba_id,
        szobaszam: b.szoba?.szobaszam || '',
        szoba_allapot: b.szoba?.allapot || 'szabad',
        erkezes_datum: b.erkezes_datum,
        tavozas_datum: b.tavozas_datum,
        vendegek_szama: b.vendegek_szama,
        statusz: b.statusz,
        vegosszeg_ft: szobaAr + etkezesAr,
        etkezesek
    };

    if (includeGuestInfo && b.felhasznalo) {
        dto.vendeg_nev = b.felhasznalo.nev;
        dto.vendeg_email = b.felhasznalo.email;
    }

    return dto;
}

async function getBookings({ felhasznalo_id, statusz, isAdmin = false } = {}) {
    let parsedUserId;
    if (felhasznalo_id !== undefined && felhasznalo_id !== '') {
        parsedUserId = Number(felhasznalo_id);
        if (!Number.isInteger(parsedUserId) || parsedUserId <= 0) {
            throw createServiceError('Érvénytelen felhasznalo_id paraméter!', 400);
        }
    }

    const rows = await foglalasRepository.findAllDetailed({
        felhasznalo_id: parsedUserId,
        statusz
    });
    return rows.map((row) => toLeanBooking(row, isAdmin));
}

async function getBookingById(id, { isAdmin = false } = {}) {
    const parsedId = Number(id);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
        throw createServiceError('Érvénytelen foglalás azonosító!', 400);
    }

    const booking = await foglalasRepository.findByIdDetailed(parsedId);
    if (!booking) {
        throw createServiceError('A keresett foglalás nem található!', 404);
    }

    return toLeanBooking(booking, isAdmin);
}

async function createBooking(
    {
        felhasznalo_id,
        szoba_id,
        erkezes_datum,
        tavozas_datum,
        vendegek_szama,
        etkezesek = []
    },
    { isAdmin = false } = {}
) {
    const [user, room] = await Promise.all([
        felhasznaloRepository.findById(felhasznalo_id),
        szobaRepository.findById(szoba_id)
    ]);

    if (!user) {
        throw createServiceError('A megadott felhasználó nem található!', 404);
    }

    if (!room) {
        throw createServiceError('A megadott szoba nem található!', 404);
    }

    if (vendegek_szama < 1 || vendegek_szama > room.ferohely) {
        throw createServiceError(
            `A(z) ${room.szobaszam}. szoba férőhelye legfeljebb ${room.ferohely} fő!`,
            400
        );
    }

    const overlapping = await foglalasRepository.findOverlappingBooking({
        szoba_id,
        erkezes_datum,
        tavozas_datum
    });
    if (overlapping) {
        throw createServiceError('Ez a szoba a megadott időszakban már foglalt!', 409);
    }

    const mergedMealsMap = new Map();

    if (Array.isArray(etkezesek) && etkezesek.length > 0) {
        const uniqueFoodIds = [...new Set(etkezesek.map((item) => Number(item.etel_id)))];
        const foundFoods = await etelRepository.findByIds(uniqueFoodIds);
        const foodsById = new Map(foundFoods.map((f) => [f.id, f]));

        for (const item of etkezesek) {
            if (item.datum < erkezes_datum || item.datum > tavozas_datum) {
                throw createServiceError(
                    `A(z) ${item.datum} étkezési dátum kívül esik a foglalás időszakán (${erkezes_datum} – ${tavozas_datum})!`,
                    400
                );
            }

            const food = foodsById.get(Number(item.etel_id));
            if (!food) {
                throw createServiceError(
                    `A kiválasztott étel (ID: ${item.etel_id}) nem található az étlapon!`,
                    404
                );
            }

            const mealKey = `${item.datum}|${food.id}|${item.megjegyzes || ''}`;
            const existing = mergedMealsMap.get(mealKey);
            if (existing) {
                existing.adag += Number(item.adag);
                if (existing.adag > 10) {
                    throw createServiceError('Egy tételből naponta legfeljebb 10 adag rendelhető!', 400);
                }
            } else {
                mergedMealsMap.set(mealKey, {
                    datum: item.datum,
                    etel_id: food.id,
                    napszak: food.kategoria,
                    adag: Number(item.adag),
                    egysegar: Number(food.ar),
                    megjegyzes: item.megjegyzes || null
                });
            }
        }
    }

    const created = await foglalasRepository.createBookingWithMeals({
        bookingData: {
            felhasznalo_id,
            szoba_id,
            erkezes_datum,
            tavozas_datum,
            vendegek_szama,
            statusz: 'fuggoben'
        },
        mealsData: [...mergedMealsMap.values()]
    });

    return toLeanBooking(created, isAdmin);
}

async function updateBookingStatus(id, statusz, { isAdmin = false } = {}) {
    const parsedId = Number(id);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
        throw createServiceError('Érvénytelen foglalás azonosító!', 400);
    }

    if (!ENGEDELYEZETT_STATUSZOK.includes(statusz)) {
        throw createServiceError(
            `Érvénytelen státusz! Megengedett értékek: ${ENGEDELYEZETT_STATUSZOK.join(', ')}.`,
            400
        );
    }

    const updated = await foglalasRepository.updateStatus(parsedId, statusz);
    if (!updated) {
        throw createServiceError('A keresett foglalás nem található!', 404);
    }

    return toLeanBooking(updated, isAdmin);
}

async function notifyRoomStateForBooking(id, allapot, callerUser) {
    const parsedId = Number(id);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
        throw createServiceError('Érvénytelen foglalás azonosító!', 400);
    }

    if (!VENDEG_SZOBA_JELZESEK.includes(allapot)) {
        throw createServiceError('Érvénytelen szobaállapot-jelzés!', 400);
    }

    const booking = await foglalasRepository.findByIdDetailed(parsedId);
    if (!booking) {
        throw createServiceError('A keresett foglalás nem található!', 404);
    }

    if (callerUser?.szerepkor === 'vendeg' && booking.felhasznalo_id !== callerUser.id) {
        throw createServiceError('Vendégként csak a saját foglalásod szobájához küldhetsz jelzést!', 403);
    }

    if (booking.statusz === 'lemondva') {
        throw createServiceError('Lemondott foglaláshoz nem küldhető szobaállapot-jelzés!', 400);
    }

    const updatedRoom = await szobaRepository.updateAllapot(booking.szoba_id, allapot);
    return {
        foglalas_id: booking.id,
        szoba_id: updatedRoom.id,
        szobaszam: updatedRoom.szobaszam,
        allapot: updatedRoom.allapot
    };
}

async function deleteBooking(id) {
    const parsedId = Number(id);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
        throw createServiceError('Érvénytelen foglalás azonosító!', 400);
    }

    const deleted = await foglalasRepository.deleteById(parsedId);
    if (!deleted) {
        throw createServiceError('A keresett foglalás nem található!', 404);
    }
}

module.exports = {
    getBookings,
    getBookingById,
    createBooking,
    updateBookingStatus,
    notifyRoomStateForBooking,
    deleteBooking
};
