const { DataTypes } = require('sequelize');

const RENDELES_STATUSZOK = ['leadva', 'keszuloben', 'elkeszult', 'kiadva'];
const NAPSZAKOK = ['reggeli', 'ebed', 'vacsora'];

module.exports = (sequelize) => {
    const EtkezesiRendeles = sequelize.define(
        'EtkezesiRendeles',
        {
            id: {
                type: DataTypes.INTEGER,
                primaryKey: true,
                autoIncrement: true
            },
            foglalas_id: {
                type: DataTypes.INTEGER,
                allowNull: false,
                references: {
                    model: 'foglalasok',
                    key: 'id'
                },
                onDelete: 'CASCADE'
            },
            etel_id: {
                type: DataTypes.INTEGER,
                allowNull: false,
                references: {
                    model: 'etelek',
                    key: 'id'
                },
                onDelete: 'CASCADE'
            },
            datum: {
                type: DataTypes.DATEONLY,
                allowNull: false
            },
            napszak: {
                type: DataTypes.ENUM(...NAPSZAKOK),
                allowNull: false,
                validate: {
                    isIn: [NAPSZAKOK]
                }
            },
            adag: {
                type: DataTypes.INTEGER,
                allowNull: false,
                defaultValue: 1,
                validate: {
                    isInt: true,
                    min: 1,
                    max: 10
                }
            },
            egysegar: {
                type: DataTypes.INTEGER,
                allowNull: false
            },
            megjegyzes: {
                type: DataTypes.STRING(255),
                allowNull: true,
                defaultValue: null
            },
            statusz: {
                type: DataTypes.ENUM(...RENDELES_STATUSZOK),
                allowNull: false,
                defaultValue: 'leadva',
                validate: {
                    isIn: [RENDELES_STATUSZOK]
                }
            },
            kezelo_konyhas_id: {
                type: DataTypes.INTEGER,
                allowNull: true,
                defaultValue: null,
                references: {
                    model: 'felhasznalok',
                    key: 'id'
                },
                onDelete: 'SET NULL'
            },
            kiadva_ido: {
                type: DataTypes.DATE,
                allowNull: true,
                defaultValue: null
            }
        },
        {
            tableName: 'etkezesi_rendelesek',
            timestamps: false
        }
    );

    EtkezesiRendeles.RENDELES_STATUSZOK = RENDELES_STATUSZOK;
    EtkezesiRendeles.NAPSZAKOK = NAPSZAKOK;
    return EtkezesiRendeles;
};
