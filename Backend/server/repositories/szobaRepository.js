const { Op } = require('sequelize');
const { sequelize, Szoba, Felszereles, SzobaFelszereles, Foglalas } = require('../models');

async function findAllWithFelszerelesek() {
    return Szoba.findAll({
        include: [
            {
                model: Felszereles,
                as: 'felszerelesek',
                attributes: ['id', 'nev'],
                through: { attributes: [] }
            }
        ],
        order: [
            ['szobaszam', 'ASC'],
            [{ model: Felszereles, as: 'felszerelesek' }, 'id', 'ASC']
        ]
    });
}

async function findAllBasic() {
    return Szoba.findAll({
        attributes: ['id', 'szobaszam', 'ferohely', 'ar_per_ej', 'allapot'],
        order: [['szobaszam', 'ASC']]
    });
}

async function findById(id) {
    return Szoba.findByPk(id);
}

async function findByIdWithFelszerelesek(id) {
    return Szoba.findByPk(id, {
        include: [
            {
                model: Felszereles,
                as: 'felszerelesek',
                attributes: ['id', 'nev'],
                through: { attributes: [] }
            }
        ],
        order: [[{ model: Felszereles, as: 'felszerelesek' }, 'id', 'ASC']]
    });
}

async function findBySzobaszam(szobaszam) {
    return Szoba.findOne({
        where: { szobaszam }
    });
}

async function findBookedRoomIdsInRange(erkezes, tavozas) {
    const overlapping = await Foglalas.findAll({
        where: {
            statusz: { [Op.ne]: 'lemondva' },
            erkezes_datum: { [Op.lt]: tavozas },
            tavozas_datum: { [Op.gt]: erkezes }
        },
        attributes: ['szoba_id']
    });

    return new Set(overlapping.map((row) => row.szoba_id));
}

async function verifyFelszerelesIds(felszerelesIds, transaction) {
    if (felszerelesIds === undefined) {
        return undefined;
    }

    if (!Array.isArray(felszerelesIds) || felszerelesIds.length === 0) {
        return [];
    }

    const uniqueIds = [...new Set(felszerelesIds.map(Number))];
    const found = await Felszereles.findAll({
        where: { id: { [Op.in]: uniqueIds } },
        attributes: ['id'],
        transaction
    });

    if (found.length !== uniqueIds.length) {
        const err = new Error('Egy vagy több megadott felszerelés ID nem szerepel a felszerelések listájában!');
        err.statusCode = 400;
        throw err;
    }

    return uniqueIds;
}

async function createRoom({ roomData, felszereles_idk }) {
    const createdId = await sequelize.transaction(async (transaction) => {
        const validIds = await verifyFelszerelesIds(felszereles_idk, transaction);
        const szoba = await Szoba.create(roomData, { transaction });

        if (Array.isArray(validIds) && validIds.length > 0) {
            await SzobaFelszereles.bulkCreate(
                validIds.map((felszId) => ({
                    szoba_id: szoba.id,
                    felszereles_id: felszId
                })),
                { transaction }
            );
        }

        return szoba.id;
    });

    return findByIdWithFelszerelesek(createdId);
}

async function updateRoom(id, { roomData, felszereles_idk }) {
    const updated = await sequelize.transaction(async (transaction) => {
        const szoba = await Szoba.findByPk(id, { transaction });
        if (!szoba) return false;

        const validIds = await verifyFelszerelesIds(felszereles_idk, transaction);

        if (Object.keys(roomData).length > 0) {
            await szoba.update(roomData, { transaction });
        }

        if (validIds !== undefined) {
            await SzobaFelszereles.destroy({
                where: { szoba_id: szoba.id },
                transaction
            });

            if (validIds.length > 0) {
                await SzobaFelszereles.bulkCreate(
                    validIds.map((felszId) => ({
                        szoba_id: szoba.id,
                        felszereles_id: felszId
                    })),
                    { transaction }
                );
            }
        }

        return true;
    });

    if (!updated) return null;
    return findByIdWithFelszerelesek(id);
}

async function updateAllapot(id, allapot) {
    const szoba = await Szoba.findByPk(id);
    if (!szoba) return null;

    await szoba.update({ allapot });
    return szoba;
}

async function deleteById(id) {
    const deletedCount = await Szoba.destroy({
        where: { id }
    });
    return deletedCount > 0;
}

module.exports = {
    findAllWithFelszerelesek,
    findAllBasic,
    findById,
    findByIdWithFelszerelesek,
    findBySzobaszam,
    findBookedRoomIdsInRange,
    createRoom,
    updateRoom,
    updateAllapot,
    deleteById
};
