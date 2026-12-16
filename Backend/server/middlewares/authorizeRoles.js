const felhasznaloRepository = require('../repositories/felhasznaloRepository');

const SZEREPKOR_MEGNEVEZES = {
    vendeg: 'Vendég (vendeg)',
    konyhas: 'Konyhás (konyhas)',
    takarito: 'Takarító (takarito)',
    admin: 'Adminisztrátor (admin)'
};

function extractBearerToken(req) {
    const authHeader = req.headers.authorization;
    if (!authHeader || typeof authHeader !== 'string') {
        return null;
    }

    const match = authHeader.match(/^Bearer\s+(\S+)$/i);
    if (!match) {
        const err = new Error('Érvénytelen Authorization fejléc formátum! Használat: Authorization: Bearer <token>');
        err.statusCode = 401;
        throw err;
    }

    return match[1].trim();
}

async function resolveCallerFromDbToken(req) {
    const token = extractBearerToken(req);
    if (!token) {
        return null;
    }

    const user = await felhasznaloRepository.findByToken(token);
    if (!user) {
        const err = new Error('Érvénytelen vagy visszavont bejelentkezési token!');
        err.statusCode = 401;
        throw err;
    }

    if (user.token_lejarat && new Date(user.token_lejarat) <= new Date()) {
        await felhasznaloRepository.clearToken(user.id);
        const err = new Error('A bejelentkezési token lejárt, kérjük jelentkezz be újra!');
        err.statusCode = 401;
        throw err;
    }

    return {
        id: user.id,
        nev: user.nev,
        email: user.email,
        szerepkor: user.szerepkor,
        token
    };
}

function authorizeRoles(...allowedRoles) {
    return async (req, res, next) => {
        try {
            const user = await resolveCallerFromDbToken(req);
            if (!user) {
                return res.status(401).json({
                    message: 'Ehhez a művelethez bejelentkezés (Authorization: Bearer <token>) szükséges!'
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
    extractBearerToken,
    resolveCallerFromDbToken
};
