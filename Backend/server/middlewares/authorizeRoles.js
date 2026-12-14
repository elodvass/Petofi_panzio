const felhasznaloRepository = require('../repositories/felhasznaloRepository');
const { verifyAuthToken, toPublicUser } = require('../services/authService');

const SZEREPKOR_MEGNEVEZES = {
    vendeg: 'Vendég (vendeg)',
    konyhas: 'Konyhás (konyhas)',
    takarito: 'Takarító (takarito)',
    admin: 'Adminisztrátor (admin)'
};

async function resolveCaller(req) {
    const authHeader = req.headers.authorization;
    if (authHeader && typeof authHeader === 'string') {
        const match = authHeader.match(/^Bearer\s+(.+)$/i);
        if (!match) {
            const err = new Error('Érvénytelen Authorization fejléc formátum! Használj Bearer tokent.');
            err.statusCode = 401;
            throw err;
        }
        const decoded = verifyAuthToken(match[1].trim());
        if (!decoded) {
            const err = new Error('Érvénytelen vagy lejárt hitelesítési token!');
            err.statusCode = 401;
            throw err;
        }
        const user = await felhasznaloRepository.findByIdPublic(Number(decoded.id));
        if (!user) {
            const err = new Error('A tokenhez tartozó felhasználó már nem létezik!');
            err.statusCode = 401;
            throw err;
        }
        return toPublicUser(user);
    }

    const headerUserId = req.headers['x-user-id'];
    if (headerUserId !== undefined && String(headerUserId).trim() !== '') {
        const parsedId = Number(headerUserId);
        if (!Number.isInteger(parsedId) || parsedId <= 0) {
            const err = new Error('Érvénytelen X-User-Id fejléc érték!');
            err.statusCode = 401;
            throw err;
        }
        const user = await felhasznaloRepository.findByIdPublic(parsedId);
        if (!user) {
            const err = new Error('A megadott felhasználó (X-User-Id) nem található!');
            err.statusCode = 401;
            throw err;
        }
        return toPublicUser(user);
    }

    const headerEmail = req.headers['x-user-email'];
    if (headerEmail !== undefined && String(headerEmail).trim() !== '') {
        const normalizedEmail = String(headerEmail).trim().toLowerCase();
        const user = await felhasznaloRepository.findByEmail(normalizedEmail);
        if (!user) {
            const err = new Error('A megadott felhasználó (X-User-Email) nem található!');
            err.statusCode = 401;
            throw err;
        }
        return toPublicUser(user);
    }

    return null;
}

function authorizeRoles(...allowedRoles) {
    return async (req, res, next) => {
        try {
            const user = await resolveCaller(req);
            if (!user) {
                return res.status(401).json({
                    message: 'Ehhez a művelethez bejelentkezés szükséges!'
                });
            }

            if (allowedRoles.length > 0 && !allowedRoles.includes(user.szerepkor)) {
                const requiredLabel = allowedRoles
                    .map((r) => SZEREPKOR_MEGNEVEZES[r] || r)
                    .join(', ');
                const currentLabel = SZEREPKOR_MEGNEVEZES[user.szerepkor] || user.szerepkor;
                return res.status(403).json({
                    message: `Nincs jogosultságod ehhez a művelethez! Szükséges szerepkör: ${requiredLabel}. Jelenlegi szerepköröd: ${currentLabel}.`
                });
            }

            req.user = user;
            return next();
        } catch (error) {
            return next(error);
        }
    };
}

module.exports = {
    authorizeRoles,
    resolveCaller
};
