const kimutatasService = require('../services/kimutatasService');

async function getSummary(req, res, next) {
    try {
        const { mettol, meddig } = req.query;
        const kimutatas = await kimutatasService.getReports({ mettol, meddig });
        res.json(kimutatas);
    } catch (error) {
        if (!error.statusCode) {
            error.publicMessage = 'Nem sikerült lekérni a kimutatásokat.';
        }
        next(error);
    }
}

module.exports = {
    getSummary
};
