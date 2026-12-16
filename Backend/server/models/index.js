const { sequelize } = require('../db');

const Felhasznalo = require('./Felhasznalo')(sequelize);
const Szoba = require('./Szoba')(sequelize);
const Felszereles = require('./Felszereles')(sequelize);
const SzobaFelszereles = require('./SzobaFelszereles')(sequelize);
const Etel = require('./Etel')(sequelize);
const Foglalas = require('./Foglalas')(sequelize);
const EtkezesiRendeles = require('./EtkezesiRendeles')(sequelize);

// Felhasználó <-> Foglalás (1:N)
Felhasznalo.hasMany(Foglalas, {
    foreignKey: 'felhasznalo_id',
    as: 'foglalasok',
    onDelete: 'CASCADE'
});
Foglalas.belongsTo(Felhasznalo, {
    foreignKey: 'felhasznalo_id',
    as: 'felhasznalo',
    onDelete: 'CASCADE'
});

// Szoba <-> Foglalás (1:N)
Szoba.hasMany(Foglalas, {
    foreignKey: 'szoba_id',
    as: 'foglalasok',
    onDelete: 'CASCADE'
});
Foglalas.belongsTo(Szoba, {
    foreignKey: 'szoba_id',
    as: 'szoba',
    onDelete: 'CASCADE'
});

// Szoba <-> Felszerelés (N:M kapcsolótábla: szoba_felszerelesek)
Szoba.belongsToMany(Felszereles, {
    through: SzobaFelszereles,
    foreignKey: 'szoba_id',
    otherKey: 'felszereles_id',
    as: 'felszerelesek'
});
Felszereles.belongsToMany(Szoba, {
    through: SzobaFelszereles,
    foreignKey: 'felszereles_id',
    otherKey: 'szoba_id',
    as: 'szobak'
});

// Foglalás <-> Étkezési rendelés <-> Étel
Foglalas.hasMany(EtkezesiRendeles, {
    foreignKey: 'foglalas_id',
    as: 'etkezesiRendelesek',
    onDelete: 'CASCADE'
});
EtkezesiRendeles.belongsTo(Foglalas, {
    foreignKey: 'foglalas_id',
    as: 'foglalas',
    onDelete: 'CASCADE'
});

Etel.hasMany(EtkezesiRendeles, {
    foreignKey: 'etel_id',
    as: 'etkezesiRendelesek',
    onDelete: 'CASCADE'
});
EtkezesiRendeles.belongsTo(Etel, {
    foreignKey: 'etel_id',
    as: 'etel',
    onDelete: 'CASCADE'
});

// Étkezési rendelés <-> Kezelő konyhás (Felhasználó)
Felhasznalo.hasMany(EtkezesiRendeles, {
    foreignKey: 'kezelo_konyhas_id',
    as: 'kezeltRendelesek',
    onDelete: 'SET NULL'
});
EtkezesiRendeles.belongsTo(Felhasznalo, {
    foreignKey: 'kezelo_konyhas_id',
    as: 'kezeloKonyhas',
    onDelete: 'SET NULL'
});

module.exports = {
    sequelize,
    Felhasznalo,
    Szoba,
    Felszereles,
    SzobaFelszereles,
    Etel,
    Foglalas,
    EtkezesiRendeles
};
