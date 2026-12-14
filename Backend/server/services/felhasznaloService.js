const felhasznaloRepository = require('../repositories/felhasznaloRepository');

const ENGEDELYEZETT_SZEREPKOROK = ['vendeg', 'konyhas', 'takarito', 'admin'];
const VEDETT_ADMIN_EMAIL = 'admin@petofi.hu';

function createServiceError(message, statusCode) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

async function getAllUsers() {
    return felhasznaloRepository.findAllPublic();
}

async function getUserById(id) {
    const parsedId = Number(id);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
        throw createServiceError('Érvénytelen felhasználó azonosító!', 400);
    }

    const user = await felhasznaloRepository.findByIdPublic(parsedId);
    if (!user) {
        throw createServiceError('A keresett felhasználó nem található!', 404);
    }

    return user;
}

async function updateUserRole(id, szerepkor) {
    const parsedId = Number(id);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
        throw createServiceError('Érvénytelen felhasználó azonosító!', 400);
    }

    if (!szerepkor || !ENGEDELYEZETT_SZEREPKOROK.includes(String(szerepkor))) {
        throw createServiceError(
            `Érvénytelen szerepkör! Megengedett értékek: ${ENGEDELYEZETT_SZEREPKOROK.join(', ')}.`,
            400
        );
    }

    const existing = await felhasznaloRepository.findById(parsedId);
    if (!existing) {
        throw createServiceError('A keresett felhasználó nem található!', 404);
    }

    if (existing.email === VEDETT_ADMIN_EMAIL && szerepkor !== 'admin') {
        throw createServiceError('Az alapértelmezett fő adminisztrátor szerepköre nem módosítható!', 400);
    }

    return felhasznaloRepository.updateRole(parsedId, String(szerepkor));
}

async function deleteUser(id) {
    const parsedId = Number(id);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
        throw createServiceError('Érvénytelen felhasználó azonosító!', 400);
    }

    const existing = await felhasznaloRepository.findById(parsedId);
    if (!existing) {
        throw createServiceError('A keresett felhasználó nem található!', 404);
    }

    if (existing.email === VEDETT_ADMIN_EMAIL) {
        throw createServiceError('Az alapértelmezett fő adminisztrátor fiók nem törölhető!', 400);
    }

    await felhasznaloRepository.deleteById(parsedId);
}

module.exports = {
    getAllUsers,
    getUserById,
    updateUserRole,
    deleteUser
};
