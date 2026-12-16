const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const MIN_JELSZO_HOSSZ = 4;
const MIN_NEV_HOSSZ = 2;

function isValidEmail(email) {
    return typeof email === 'string' && email.length <= 100 && EMAIL_REGEX.test(email);
}

function validateRegister(req, res, next) {
    const { nev, email, jelszo } = req.body || {};

    if (!nev || !email || !jelszo) {
        return res.status(400).json({
            message: 'Minden mező (név, email, jelszó) kitöltése kötelező!'
        });
    }

    const trimmedName = String(nev).trim();
    const normalizedEmail = String(email).trim().toLowerCase();
    const rawPassword = String(jelszo);

    if (trimmedName.length < MIN_NEV_HOSSZ) {
        return res.status(400).json({
            message: `A névnek legalább ${MIN_NEV_HOSSZ} karakter hosszúnak kell lennie!`
        });
    }

    if (!isValidEmail(normalizedEmail)) {
        return res.status(400).json({
            message: 'Érvénytelen email cím formátum! (Példa: vendeg@pelda.hu)'
        });
    }

    if (rawPassword.length < MIN_JELSZO_HOSSZ) {
        return res.status(400).json({
            message: `A jelszónak legalább ${MIN_JELSZO_HOSSZ} karakter hosszúnak kell lennie!`
        });
    }

    req.body.nev = trimmedName;
    req.body.email = normalizedEmail;
    req.body.jelszo = rawPassword;

    return next();
}

function validateLogin(req, res, next) {
    const { email, jelszo } = req.body || {};

    if (!email || !jelszo) {
        return res.status(400).json({
            message: 'Kérjük, add meg az email címet és a jelszót!'
        });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
        return res.status(400).json({
            message: 'Érvénytelen email cím formátum!'
        });
    }

    req.body.email = normalizedEmail;
    req.body.jelszo = String(jelszo);

    return next();
}

module.exports = {
    EMAIL_REGEX,
    isValidEmail,
    validateRegister,
    validateLogin
};
