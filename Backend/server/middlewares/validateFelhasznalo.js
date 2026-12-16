const ENGEDELYEZETT_SZEREPKOROK = ['vendeg', 'konyhas', 'takarito', 'admin'];

function validateSzerepkor(req, res, next) {
    const { szerepkor } = req.body || {};
    if (!szerepkor || !ENGEDELYEZETT_SZEREPKOROK.includes(String(szerepkor))) {
        return res.status(400).json({
            message: `Érvénytelen szerepkör! Megengedett értékek: ${ENGEDELYEZETT_SZEREPKOROK.join(', ')}.`
        });
    }

    req.body.szerepkor = String(szerepkor);
    return next();
}

module.exports = {
    ENGEDELYEZETT_SZEREPKOROK,
    validateSzerepkor
};
