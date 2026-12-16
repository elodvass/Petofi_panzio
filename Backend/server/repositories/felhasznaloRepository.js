const { Felhasznalo } = require('../models');

const PUBLIC_ATTRIBUTES = ['id', 'nev', 'email', 'szerepkor'];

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

async function findByToken(token) {
    if (!token) return null;
    return Felhasznalo.findOne({
        where: { auth_token: token }
    });
}

async function saveToken(id, token, tokenLejarat) {
    const user = await Felhasznalo.findByPk(id);
    if (!user) return null;

    await user.update({
        auth_token: token,
        token_lejarat: tokenLejarat
    });
    return user;
}

async function clearToken(id) {
    const user = await Felhasznalo.findByPk(id);
    if (!user) return false;

    await user.update({
        auth_token: null,
        token_lejarat: null
    });
    return true;
}

async function createUser({ nev, email, jelszo, szerepkor = 'vendeg', auth_token = null, token_lejarat = null }) {
    return Felhasznalo.create({
        nev,
        email,
        jelszo,
        szerepkor,
        auth_token,
        token_lejarat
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
    findByToken,
    saveToken,
    clearToken,
    createUser,
    updateRole,
    deleteById
};
