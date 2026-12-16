const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
    return sequelize.define(
        'Felhasznalo',
        {
            id: {
                type: DataTypes.INTEGER,
                primaryKey: true,
                autoIncrement: true
            },
            nev: {
                type: DataTypes.STRING(100),
                allowNull: false
            },
            email: {
                type: DataTypes.STRING(100),
                allowNull: false,
                unique: true
            },
            jelszo: {
                type: DataTypes.STRING(255),
                allowNull: false
            },
            szerepkor: {
                type: DataTypes.ENUM('vendeg', 'konyhas', 'takarito', 'admin'),
                allowNull: false,
                defaultValue: 'vendeg',
                validate: {
                    isIn: [['vendeg', 'konyhas', 'takarito', 'admin']]
                }
            },
            auth_token: {
                type: DataTypes.STRING(255),
                allowNull: true,
                defaultValue: null
            },
            token_lejarat: {
                type: DataTypes.DATE,
                allowNull: true,
                defaultValue: null
            }
        },
        {
            tableName: 'felhasznalok',
            timestamps: true,
            createdAt: 'letrehozva',
            updatedAt: false
        }
    );
};
