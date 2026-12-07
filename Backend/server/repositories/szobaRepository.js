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
            [{ model: Felszereles, as: 'felszerelesek' }, 'nev', 'ASC']
        ]
    });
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
        order: [[{ model: Felszereles, as: 'felszerelesek' }, 'nev', 'ASC']]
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

async function resolveFelszerelesIds({ felszereles_idk, felszerelesek } = {}, transaction) {
    if (felszereles_idk === undefined && felszerelesek === undefined) {
        return undefined;
    }

    const rawItems = [...(felszereles_idk || []), ...(felszerelesek || [])];
    if (rawItems.length === 0) {
        return [];
    }

    const numericIds = [];
    const names = [];

    for (const item of rawItems) {
        if (typeof item === 'number' || (typeof item === 'string' && /^\d+$/.test(item.trim()))) {
            const parsed = Number(item);
            if (!Number.isInteger(parsed) || parsed <= 0) {
                const err = new Error('Érvénytelen felszerelés azonosító!');
                err.statusCode = 400;
                throw err;
            }
            numericIds.push(parsed);
        } else if (typeof item === 'string' && item.trim()) {
            names.push(item.trim());
        } else {
            const err = new Error('Érvénytelen felszerelés elem!');
            err.statusCode = 400;
            throw err;
        }
    }

    const resolvedIds = new Set();

    if (numericIds.length > 0) {
        const uniqueIds = [...new Set(numericIds)];
        const foundById = await Felszereles.findAll({
            where: { id: { [Op.in]: uniqueIds } },
            transaction
        });
        if (foundById.length !== uniqueIds.length) {
            const err = new Error('Egy vagy több megadott felszerelés azonosító nem létezik!');
            err.statusCode = 400;
            throw err;
        }
        for (const row of foundById) {
            resolvedIds.add(row.id);
        }
    }

    if (names.length > 0) {
        const uniqueNames = [...new Set(names)];
        const foundByName = await Felszereles.findAll({
            where: { nev: { [Op.in]: uniqueNames } },
            transaction
        });
        if (foundByName.length !== uniqueNames.length) {
            const err = new Error('Egy vagy több megadott felszerelés név nem létezik!');
            err.statusCode = 400;
            throw err;
        }
        for (const row of foundByName) {
            resolvedIds.add(row.id);
        }
    }

    return [...resolvedIds];
}

async function createRoom({ roomData, felszereles_idk, felszerelesek }) {
    const createdId = await sequelize.transaction(async (transaction) => {
        const resolvedIds = await resolveFelszerelesIds({ felszereles_idk, felszerelesek }, transaction);
        const szoba = await Szoba.create(roomData, { transaction });

        if (Array.isArray(resolvedIds) && resolvedIds.length > 0) {
            await SzobaFelszereles.bulkCreate(
                resolvedIds.map((felszId) => ({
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

async function updateRoom(id, { roomData, felszereles_idk, felszerelesek }) {
    const updated = await sequelize.transaction(async (transaction) => {
        const szoba = await Szoba.findByPk(id, { transaction });
        if (!szoba) return false;

        const resolvedIds = await resolveFelszerelesIds({ felszereles_idk, felszerelesek }, transaction);

        if (Object.keys(roomData).length > 0) {
            await szoba.update(roomData, { transaction });
        }

        if (resolvedIds !== undefined) {
            await SzobaFelszereles.destroy({
                where: { szoba_id: szoba.id },
                transaction
            });

            if (resolvedIds.length > 0) {
                await SzobaFelszereles.bulkCreate(
                    resolvedIds.map((felszId) => ({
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
    return findByIdWithFelszerelesek(id);
}

async function deleteById(id) {
    const deletedCount = await Szoba.destroy({
        where: { id }
    });
    return deletedCount > 0;
}

module.exports = {
    findAllWithFelszerelesek,
    findByIdWithFelszerelesek,
    findBySzobaszam,
    findBookedRoomIdsInRange,
    createRoom,
    updateRoom,
    updateAllapot,
    deleteById
};
