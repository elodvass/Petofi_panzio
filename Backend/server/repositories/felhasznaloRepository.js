const { Felhasznalo } = require('../models');

const PUBLIC_ATTRIBUTES = ['id', 'nev', 'email', 'szerepkor', 'letrehozva'];

async function findAllPublic() {
    return Felhasznalo.findAll({
        attributes: PUBLIC_ATTRIBUTES,
        order: [['id', 'ASC']]
    });
}

async function findById(id) {
    return Felhasznalo.findByPk(id);
}

async function findByIdPublic(id) {
    return Felhasznalo.findByPk(id, {
        attributes: PUBLIC_ATTRIBUTES
    });
}

async function findByEmail(email) {
    return Felhasznalo.findOne({
        where: { email }
    });
}

async function findIdByEmail(email) {
    return Felhasznalo.findOne({
        where: { email },
        attributes: ['id']
    });
}

async function createUser({ nev, email, jelszo, szerepkor = 'vendeg' }) {
    return Felhasznalo.create({
        nev,
        email,
        jelszo,
        szerepkor
    });
}

async function updateRole(id, szerepkor) {
    const user = await Felhasznalo.findByPk(id);
    if (!user) return null;

    await user.update({ szerepkor });
    return findByIdPublic(id);
}

async function deleteById(id) {
    const deletedCount = await Felhasznalo.destroy({
        where: { id }
    });
    return deletedCount > 0;
}

module.exports = {
    findAllPublic,
    findById,
    findByIdPublic,
    findByEmail,
    findIdByEmail,
    createUser,
    updateRole,
    deleteById
};
