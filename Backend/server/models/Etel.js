const { DataTypes } = require('sequelize');

const ETEL_KATEGORIAK = ['reggeli', 'ebed', 'vacsora'];

module.exports = (sequelize) => {
    const Etel = sequelize.define(
        'Etel',
        {
            id: {
                type: DataTypes.INTEGER,
                primaryKey: true,
                autoIncrement: true
            },
            nev: {
                type: DataTypes.STRING(150),
                allowNull: false
            },
            kategoria: {
                type: DataTypes.ENUM(...ETEL_KATEGORIAK),
                allowNull: false,
                validate: {
                    isIn: [ETEL_KATEGORIAK]
                }
            },
            leiras: {
                type: DataTypes.TEXT,
                allowNull: false
            },
            ar: {
                type: DataTypes.INTEGER,
                allowNull: false
            }
        },
        {
            tableName: 'etelek',
            timestamps: false
        }
    );

    Etel.ETEL_KATEGORIAK = ETEL_KATEGORIAK;
    return Etel;
};
