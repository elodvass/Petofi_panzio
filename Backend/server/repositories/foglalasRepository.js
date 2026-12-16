const { Op } = require('sequelize');
const {
    sequelize,
    Foglalas,
    Felhasznalo,
    Szoba,
    EtkezesiRendeles,
    Etel
} = require('../models');

const LEAN_INCLUDES = [
    {
        model: Felhasznalo,
        as: 'felhasznalo',
        attributes: ['id', 'nev', 'email']
    },
    {
        model: Szoba,
        as: 'szoba',
        attributes: ['id', 'szobaszam', 'ar_per_ej', 'allapot']
    },
    {
        model: EtkezesiRendeles,
        as: 'etkezesiRendelesek',
        attributes: ['id', 'datum', 'napszak', 'adag', 'egysegar', 'megjegyzes', 'statusz'],
        include: [
            {
                model: Etel,
                as: 'etel',
                attributes: ['id', 'nev']
            }
        ]
    }
];

async function findAllDetailed({ felhasznalo_id, statusz } = {}) {
    const where = {};
    if (felhasznalo_id !== undefined && felhasznalo_id !== null) {
        where.felhasznalo_id = felhasznalo_id;
    }
    if (statusz !== undefined && statusz !== '') {
        where.statusz = statusz;
    }

    return Foglalas.findAll({
        where,
        include: LEAN_INCLUDES,
        order: [
            ['id', 'DESC'],
            [{ model: EtkezesiRendeles, as: 'etkezesiRendelesek' }, 'datum', 'ASC'],
            [{ model: EtkezesiRendeles, as: 'etkezesiRendelesek' }, 'id', 'ASC']
        ]
    });
}

async function findByIdDetailed(id) {
    return Foglalas.findByPk(id, {
        include: LEAN_INCLUDES,
        order: [
            [{ model: EtkezesiRendeles, as: 'etkezesiRendelesek' }, 'datum', 'ASC'],
            [{ model: EtkezesiRendeles, as: 'etkezesiRendelesek' }, 'id', 'ASC']
        ]
    });
}

async function findOverlappingBooking({ szoba_id, erkezes_datum, tavozas_datum, excludeId, transaction } = {}) {
    const where = {
        szoba_id,
        statusz: { [Op.ne]: 'lemondva' },
        erkezes_datum: { [Op.lt]: tavozas_datum },
        tavozas_datum: { [Op.gt]: erkezes_datum }
    };

    if (excludeId !== undefined && excludeId !== null) {
        where.id = { [Op.ne]: excludeId };
    }

    return Foglalas.findOne({ where, transaction });
}

async function createBookingWithMeals({ bookingData, mealsData }) {
    const createdId = await sequelize.transaction(async (transaction) => {
        const overlapping = await findOverlappingBooking({
            szoba_id: bookingData.szoba_id,
            erkezes_datum: bookingData.erkezes_datum,
            tavozas_datum: bookingData.tavozas_datum,
            transaction
        });

        if (overlapping) {
            const err = new Error('Ez a szoba a megadott időszakban már foglalt!');
            err.statusCode = 409;
            throw err;
        }

        const foglalas = await Foglalas.create(bookingData, { transaction });

        if (mealsData.length > 0) {
            const rowsToInsert = mealsData.map((meal) => ({
                foglalas_id: foglalas.id,
                etel_id: meal.etel_id,
                datum: meal.datum,
                napszak: meal.napszak,
                adag: meal.adag,
                egysegar: meal.egysegar,
                megjegyzes: meal.megjegyzes || null,
                statusz: 'leadva'
            }));
            await EtkezesiRendeles.bulkCreate(rowsToInsert, {
                transaction,
                validate: true
            });
        }

        return foglalas.id;
    });

    return findByIdDetailed(createdId);
}

async function updateStatus(id, statusz) {
    const foglalas = await Foglalas.findByPk(id);
    if (!foglalas) return null;

    await foglalas.update({ statusz });
    return findByIdDetailed(id);
}

async function deleteById(id) {
    const deletedCount = await Foglalas.destroy({
        where: { id }
    });
    return deletedCount > 0;
}

module.exports = {
    findAllDetailed,
    findByIdDetailed,
    findOverlappingBooking,
    createBookingWithMeals,
    updateStatus,
    deleteById
};
