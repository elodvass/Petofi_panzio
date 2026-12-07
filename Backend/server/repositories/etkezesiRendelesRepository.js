const { Op } = require('sequelize');
const {
    EtkezesiRendeles,
    Foglalas,
    Szoba,
    Felhasznalo,
    Etel
} = require('../models');

function buildIncludes({ szoba_id, kategoria, includeCancelled = false } = {}) {
    const foglalasWhere = {};
    if (!includeCancelled) {
        foglalasWhere.statusz = { [Op.ne]: 'lemondva' };
    }
    if (szoba_id !== undefined) {
        foglalasWhere.szoba_id = szoba_id;
    }

    const etelWhere = {};
    if (kategoria !== undefined) {
        etelWhere.kategoria = kategoria;
    }

    return [
        {
            model: Etel,
            as: 'etel',
            required: true,
            ...(Object.keys(etelWhere).length > 0 ? { where: etelWhere } : {})
        },
        {
            model: Foglalas,
            as: 'foglalas',
            required: true,
            ...(Object.keys(foglalasWhere).length > 0 ? { where: foglalasWhere } : {}),
            include: [
                {
                    model: Szoba,
                    as: 'szoba',
                    attributes: ['id', 'szobaszam', 'ferohely', 'allapot']
                },
                {
                    model: Felhasznalo,
                    as: 'felhasznalo',
                    attributes: ['id', 'nev', 'email']
                }
            ]
        }
    ];
}

async function findAllDetailed({ datum, statusz, szoba_id, kategoria, includeCancelled = false } = {}) {
    const where = {};
    if (datum !== undefined) {
        where.datum = datum;
    }
    if (statusz !== undefined) {
        where.statusz = statusz;
    }

    return EtkezesiRendeles.findAll({
        where,
        include: buildIncludes({ szoba_id, kategoria, includeCancelled }),
        order: [
            ['datum', 'ASC'],
            ['id', 'ASC']
        ]
    });
}

async function findByIdDetailed(id) {
    return EtkezesiRendeles.findByPk(id, {
        include: buildIncludes({ includeCancelled: true })
    });
}

async function updateStatus(id, statusz) {
    const row = await EtkezesiRendeles.findByPk(id);
    if (!row) return null;

    await row.update({ statusz });
    return findByIdDetailed(id);
}

module.exports = {
    findAllDetailed,
    findByIdDetailed,
    updateStatus
};
