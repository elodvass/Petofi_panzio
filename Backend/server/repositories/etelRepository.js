const { Op } = require('sequelize');
const { sequelize, Etel, NapiMenu } = require('../models');

async function findAllOrderedById() {
    return Etel.findAll({
        order: [['id', 'ASC']]
    });
}

async function findById(id) {
    return Etel.findByPk(id);
}

async function findByIds(ids) {
    if (!ids.length) return [];
    return Etel.findAll({
        where: {
            id: { [Op.in]: ids }
        }
    });
}

async function createEtel(data) {
    return Etel.create(data);
}

async function updateEtel(id, data) {
    const etel = await Etel.findByPk(id);
    if (!etel) return null;

    await etel.update(data);
    return etel;
}

async function deleteEtelById(id) {
    const deletedCount = await Etel.destroy({
        where: { id }
    });
    return deletedCount > 0;
}

async function findDailyMenusByDate(datum) {
    return NapiMenu.findAll({
        where: { datum },
        include: [
            {
                model: Etel,
                as: 'etel'
            }
        ],
        order: [['id', 'ASC']]
    });
}

async function findDailyMenusByDateRange(startDate, endDate) {
    return NapiMenu.findAll({
        where: {
            datum: { [Op.between]: [startDate, endDate] }
        },
        include: [
            {
                model: Etel,
                as: 'etel'
            }
        ],
        order: [
            ['datum', 'ASC'],
            ['id', 'ASC']
        ]
    });
}

async function upsertDailyMenuSlots(datum, slots) {
    return sequelize.transaction(async (transaction) => {
        for (const slot of slots) {
            const existing = await NapiMenu.findOne({
                where: {
                    datum,
                    kategoria: slot.kategoria,
                    opcio: slot.opcio
                },
                transaction
            });

            if (existing) {
                await existing.update({ etel_id: slot.etel_id }, { transaction });
            } else {
                await NapiMenu.create(
                    {
                        datum,
                        kategoria: slot.kategoria,
                        opcio: slot.opcio,
                        etel_id: slot.etel_id
                    },
                    { transaction }
                );
            }
        }
    });
}

async function deleteDailyMenuByDate(datum) {
    return NapiMenu.destroy({
        where: { datum }
    });
}

module.exports = {
    findAllOrderedById,
    findById,
    findByIds,
    createEtel,
    updateEtel,
    deleteEtelById,
    findDailyMenusByDate,
    findDailyMenusByDateRange,
    upsertDailyMenuSlots,
    deleteDailyMenuByDate
};
