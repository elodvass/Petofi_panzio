const { Op } = require('sequelize');
const { Etel } = require('../models');

async function findAll({ kategoria } = {}) {
    const where = {};
    if (kategoria) {
        where.kategoria = kategoria;
    }

    return Etel.findAll({
        where,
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

module.exports = {
    findAll,
    findById,
    findByIds,
    createEtel,
    updateEtel,
    deleteEtelById
};
