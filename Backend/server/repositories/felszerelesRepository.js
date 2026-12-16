const { Felszereles } = require('../models');

async function findAllOrdered() {
    return Felszereles.findAll({
        attributes: ['id', 'nev'],
        order: [['id', 'ASC']]
    });
}

module.exports = {
    findAllOrdered
};
