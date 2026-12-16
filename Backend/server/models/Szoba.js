const { DataTypes } = require('sequelize');

const SZOBA_ALLAPOTOK = [
    'szabad',
    'foglalt',
    'takaritast_ker',
    'vendeg_elment',
    'takaritas_alatt'
];

module.exports = (sequelize) => {
    const Szoba = sequelize.define(
        'Szoba',
        {
            id: {
                type: DataTypes.INTEGER,
                primaryKey: true,
                autoIncrement: true
            },
            szobaszam: {
                type: DataTypes.STRING(10),
                allowNull: false,
                unique: true
            },
            ferohely: {
                type: DataTypes.INTEGER,
                allowNull: false
            },
            ar_per_ej: {
                type: DataTypes.INTEGER,
                allowNull: false
            },
            leiras: {
                type: DataTypes.TEXT,
                allowNull: false
            },
            allapot: {
                type: DataTypes.ENUM(...SZOBA_ALLAPOTOK),
                allowNull: false,
                defaultValue: 'szabad',
                validate: {
                    isIn: [SZOBA_ALLAPOTOK]
                }
            }
        },
        {
            tableName: 'szobak',
            timestamps: false
        }
    );

    Szoba.SZOBA_ALLAPOTOK = SZOBA_ALLAPOTOK;
    return Szoba;
};
