const { Op } = require('sequelize');
const {
    EtkezesiRendeles,
    Foglalas,
    Szoba,
    Felhasznalo,
    Etel
} = require('../models');

function buildIncludes({ szoba_id, includeCancelled = false } = {}) {
    const foglalasWhere = {};
    if (!includeCancelled) {
        foglalasWhere.statusz = { [Op.ne]: 'lemondva' };
    }
    if (szoba_id !== undefined) {
        foglalasWhere.szoba_id = szoba_id;
    }

    return [
        {
            model: Etel,
            as: 'etel',
            required: true,
            attributes: ['id', 'nev', 'kategoria']
        },
        {
            model: Foglalas,
            as: 'foglalas',
            required: true,
            attributes: ['id', 'szoba_id', 'statusz'],
            ...(Object.keys(foglalasWhere).length > 0 ? { where: foglalasWhere } : {}),
            include: [
                {
                    model: Szoba,
                    as: 'szoba',
                    attributes: ['id', 'szobaszam']
                }
            ]
        },
        {
            model: Felhasznalo,
            as: 'kezeloKonyhas',
            required: false,
            attributes: ['id', 'nev']
        }
    ];
}

async function findAllDetailed({ datum, napszak, statusz, szoba_id, includeCancelled = false } = {}) {
    const where = {};
    if (datum !== undefined) {
        where.datum = datum;
    }
    if (napszak !== undefined) {
        where.napszak = napszak;
    }
    if (statusz !== undefined) {
        where.statusz = statusz;
    }

    return EtkezesiRendeles.findAll({
        where,
        include: buildIncludes({ szoba_id, includeCancelled }),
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

async function updateStatus(id, { statusz, kezelo_konyhas_id }) {
    const row = await EtkezesiRendeles.findByPk(id);
    if (!row) return null;

    const updatePayload = {
        statusz,
        kezelo_konyhas_id: kezelo_konyhas_id || row.kezelo_konyhas_id,
        kiadva_ido: statusz === 'kiadva' ? new Date() : null
    };

    await row.update(updatePayload);
    return findByIdDetailed(id);
}

module.exports = {
    findAllDetailed,
    findByIdDetailed,
    updateStatus
};
